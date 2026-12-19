import { currencies, defaultPricing, pricingFor, type Currency } from '@/lib/pricing'
import { z } from 'zod'
import { catalogText } from '@/lib/catalog'
import { FieldValue } from 'firebase-admin/firestore'
import { getAdminAuth, getAdminDb } from '@/firebase/admin'
import { MAX_ORDER_QUANTITY, STOCK_TRACKING_ENABLED } from '@/lib/utils'
import { DELIVERY_COUNTRY, DELIVERY_PROVINCE, DELIVERY_SETTINGS_DOC, deliveryFeeCents, isMunicipalityId, municipalityName, parseDeliverySettings } from '@/lib/delivery'
import { documentId } from '@/lib/validation'
import { cartLineKey, findVariant, isPurchasableChoice, parseVariants, variantText } from '@/lib/variants'
import type { OrderItem, RecipientData } from '@/types'

export const orderInput = z.object({
  currency: z.enum(currencies),
  locale: z.enum(['en', 'es']).optional(),
  recipientId: documentId,
  items: z.array(z.object({
    productId: documentId,
    /** The chosen option; required exactly when the product has options. */
    variantId: z.string().min(1).max(64).optional(),
    quantity: z.number().int().min(1).max(MAX_ORDER_QUANTITY),
  })).min(1).max(50),
  expectedTotalCents: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
})

export type OrderInput = z.infer<typeof orderInput>

export class OrderError extends Error {
  constructor(message: string, readonly status = 400, readonly code?: string) {
    super(message)
  }
}

export function orderErrorResponse(error: unknown) {
  if (error instanceof OrderError) {
    return Response.json({ error: error.message, code: error.code }, { status: error.status })
  }
  console.error('Order creation failed', error)
  return Response.json({ error: 'Ordering is temporarily unavailable' }, { status: 502 })
}

export async function verifiedBuyer(request: Request) {
  const token = request.headers.get('authorization')?.match(/^Bearer (\S+)$/i)?.[1]
  if (!token) throw new OrderError('Sign in to continue', 401)
  const buyer = await getAdminAuth().verifyIdToken(token, true).catch(() => null)
  if (!buyer) throw new OrderError('Sign in to continue', 401)
  if (!buyer.email_verified) throw new OrderError('Verify your email to continue', 403)
  return buyer.uid
}

const shipping = z.object({
  fullName: z.string(),
  address: z.string(),
  city: z.string(),
  state: z.string(),
  zipCode: z.string(),
  country: z.string(),
  phone: z.string(),
})

/** What the buyer needs to compose the WhatsApp message. */
export interface CreatedOrder {
  id: string
  items: OrderItem[]
  recipientData: RecipientData
  subtotal: number
  currency: Currency
  exchangeRate: number
  taxRate: number
  tax: number
  deliveryFee: number
  deliveryMunicipality: string
  total: number
}

function firstImage(images: unknown): string {
  if (!Array.isArray(images)) return ''
  if (typeof images[0] === 'string') return images[0]
  return images
    .filter(image => typeof image?.url === 'string')
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))[0]?.url ?? ''
}

/**
 * Creates `orders/{id}` as a pending WhatsApp order: products plus home delivery
 * to the recipient's municipality (priced in `settings/delivery`), plus tax on products only. While STOCK_TRACKING_ENABLED,
 * it also reserves the stock in the same transaction, so two buyers can never
 * take the same last unit.
 * Payment is arranged outside the site; the admin then marks the order paid,
 * or cancels it (which gives the stock back, see functions/src/index.ts).
 */
export async function createPendingOrder(uid: string, input: OrderInput): Promise<CreatedOrder> {
  const { recipientId, items: cart, expectedTotalCents } = input
  if (new Set(cart.map(item => cartLineKey(item.productId, item.variantId))).size !== cart.length) {
    throw new OrderError('Duplicate products')
  }

  const db = getAdminDb()
  const recipient = (await db.collection('recipients').doc(recipientId).get()).data()
  if (recipient?.userId !== uid) throw new OrderError('Recipient not found', 404)
  const address = shipping.safeParse(recipient)
  if (!address.success) throw new OrderError('Invalid delivery address')
  const municipality = recipient.municipality
  if (!isMunicipalityId(municipality)) {
    throw new OrderError("Choose the recipient's municipality", 400, 'MUNICIPALITY_REQUIRED')
  }
  // Recipients are written from the browser: derive the place from the municipality
  // we charge delivery for, so the stored address can't disagree with the fee.
  const recipientData: RecipientData = {
    ...address.data,
    city: municipalityName(municipality)!,
    state: DELIVERY_PROVINCE,
    zipCode: '',
    country: DELIVERY_COUNTRY,
  }

  // One product can appear in several lines (one per option): read it once.
  const productIds = [...new Set(cart.map(item => item.productId))]
  const productRefs = productIds.map(id => db.collection('products').doc(id))
  const orderRef = db.collection('orders').doc()
  const deliveryRef = db.collection(DELIVERY_SETTINGS_DOC.collection).doc(DELIVERY_SETTINGS_DOC.id)

  return db.runTransaction(async transaction => {
    const [deliverySnapshot, ...snapshots] = await transaction.getAll(deliveryRef, ...productRefs)
    const productsById = new Map(snapshots.map((snapshot, index) => [productIds[index], snapshot.data()]))
    const feeCents = deliveryFeeCents(parseDeliverySettings(deliverySnapshot.data()), municipality)
    if (feeCents === null) {
      throw new OrderError("We don't deliver to that municipality right now", 409, 'DELIVERY_UNAVAILABLE')
    }
    const pricing = pricingFor(input.currency, deliverySnapshot.data()?.pricing ?? defaultPricing)
    if (!pricing) throw new OrderError('Currency unavailable', 409, 'CART_CHANGED')
    // Units per product across all its option lines: stock is per product.
    const unitsByProduct = new Map<string, number>()
    for (const { productId, quantity } of cart) {
      unitsByProduct.set(productId, (unitsByProduct.get(productId) ?? 0) + quantity)
    }
    const stockOf = (product: FirebaseFirestore.DocumentData | undefined) =>
      Number(product?.stockQuantity ?? product?.stock)

    let subtotalCents = 0
    const items: OrderItem[] = cart.map(({ productId, variantId, quantity }) => {
      const product = productsById.get(productId)
      const stock = stockOf(product)
      const title = product && input.locale
        ? catalogText(product, input.locale).name
        : product?.name ?? product?.title
      const cents = pricing.convert(Math.round(Number(product?.pricePerUnit ?? product?.price) * 100))
      const units = unitsByProduct.get(productId)!
      const inStock = !STOCK_TRACKING_ENABLED || (Number.isSafeInteger(stock) && stock >= units)
      const variants = parseVariants(product?.variants)
      if (!product || (product.active ?? product.isActive) === false || !inStock ||
          !isPurchasableChoice({ variants }, variantId) ||
          !Number.isSafeInteger(cents) || cents < 1 || typeof title !== 'string' || !title.trim()) {
        throw new OrderError('An item is no longer available in that quantity', 409, 'OUT_OF_STOCK')
      }
      subtotalCents += cents * quantity
      const variant = findVariant({ variants }, variantId)
      const language = input.locale ?? 'es'
      return {
        productId,
        title,
        // Firestore rejects undefined fields: only lines with an option carry these.
        ...(variant && variants ? {
          variantId: variant.id,
          variant: variantText(variant.name, language),
          variantLabel: variantText(variants.label, language),
        } : {}),
        quantity,
        price: cents / 100,
        image: variant?.image ?? firstImage(product.images),
      }
    })
    const amounts = pricing.totals(subtotalCents, feeCents)
    const totalCents = amounts.total
    if (totalCents !== expectedTotalCents) throw new OrderError('Cart prices changed', 409, 'CART_CHANGED')

    if (STOCK_TRACKING_ENABLED) {
      productRefs.forEach(product => transaction.update(product, {
        stockQuantity: stockOf(productsById.get(product.id)) - unitsByProduct.get(product.id)!,
        updatedAt: FieldValue.serverTimestamp(),
      }))
    }
    const summary = {
      items,
      recipientData,
      subtotal: subtotalCents / 100,
      currency: input.currency,
      taxRate: pricing.taxRate,
      exchangeRate: pricing.exchangeRate,
      tax: amounts.tax / 100,
      deliveryFee: amounts.delivery / 100,
      deliveryMunicipality: municipalityName(municipality)!,
      total: totalCents / 100,
    }
    transaction.create(orderRef, {
      userId: uid,
      ...summary,
      totalCents,
      status: 'pending',
      paymentMethod: 'whatsapp',
      // Only reserved orders get their stock back when cancelled (functions/src/index.ts).
      inventoryReserved: STOCK_TRACKING_ENABLED,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    })
    return { id: orderRef.id, ...summary }
  })
}
