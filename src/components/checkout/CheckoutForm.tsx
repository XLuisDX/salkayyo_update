'use client'

import { useCallback, useState, useEffect } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { motion } from 'framer-motion'
import { Loader2, LogIn, MessageCircle, ShoppingCart } from 'lucide-react'
import { useCart } from '@/context/CartContext'
import { useAuth } from '@/context/AuthContext'
import { Recipient } from '@/types'
import { auth } from '@/firebase/config'
import { Link, useRouter } from '@/i18n/routing'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/common/EmptyState'
import { RecipientsService } from '@/services/recipients.service'
import { currencies, paymentLocations, pricingFor, type Currency, type PaymentLocation, type Pricing } from '@/lib/pricing'
import { DeliveryService } from '@/services/delivery.service'
import { deliveryFeeCents, municipalityName, type DeliverySettings } from '@/lib/delivery'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { formatPrice } from '@/lib/utils'
import { cartLineKey, findVariant, variantText } from '@/lib/variants'
import type { WhatsAppOrder } from '@/lib/whatsapp'
import { useWhatsAppOrderUrl } from '@/hooks/useWhatsAppOrderUrl'
import { toast } from 'sonner'
import { RecipientSelector } from './RecipientSelector'
import { GuestRecipientForm, type GuestRecipient } from './GuestRecipientForm'

/** Server error codes that mean "the cart no longer matches the catalog". */
const CART_ERRORS = new Set(['CART_CHANGED', 'OUT_OF_STOCK'])
/** Server error codes about the recipient's delivery. */
const DELIVERY_ERRORS = new Set(['DELIVERY_UNAVAILABLE', 'MUNICIPALITY_REQUIRED'])

/**
 * Checkout for a signed-in buyer (one of their saved recipients) or, when
 * nobody is signed in, a guest checkout: the recipient is typed in here and
 * the order is created without an account (POST /api/orders/guest). Guest
 * checkout exists because Firebase Auth can't be reached from Cuba.
 */
export function CheckoutForm() {
  const locale = useLocale()
  const t = useTranslations('checkout')
  const tCart = useTranslations('cart')
  const { cart, clearCart, isReady: cartReady, syncWithCatalog } = useCart()
  const { user } = useAuth()
  const [recipients, setRecipients] = useState<Recipient[]>([])
  const [selectedRecipient, setSelectedRecipient] = useState<Recipient | null>(null)
  const [guestRecipient, setGuestRecipient] = useState<GuestRecipient | null>(null)
  // A guest can't open the order page (it needs an account): once sent, the
  // order stays here with a button to (re)open WhatsApp.
  const [guestOrder, setGuestOrder] = useState<WhatsAppOrder | null>(null)
  const isGuest = !user
  // Where the order goes: the saved recipient, or the one the guest typed in.
  const destination = isGuest ? guestRecipient : selectedRecipient
  const router = useRouter()
  const buildWhatsAppUrl = useWhatsAppOrderUrl()
  const [loading, setLoading] = useState(false)
  const [loadingRecipients, setLoadingRecipients] = useState(true)
  const [catalogSynced, setCatalogSynced] = useState(false)
  // null while loading; delivery prices come from Admin → Delivery.
  const [currency, setCurrency] = useState<Currency | null>(null)
  // Paying from the island is tax-free; the buyer has to choose, nothing is assumed.
  const [paymentLocation, setPaymentLocation] = useState<PaymentLocation | null>(null)
  const [rates, setRates] = useState<Pricing | null>(null)
  const [deliverySettings, setDeliverySettings] = useState<DeliverySettings | null>(null)
  const [deliveryLoadFailed, setDeliveryLoadFailed] = useState(false)

  /** Loads current delivery prices; resolves to them (or null on failure). */
  const loadDeliverySettings = useCallback(async () => {
    try {
      const { delivery: settings, pricing } = await DeliveryService.getSettings()
      setRates(pricing)
      if (!pricing.eurPerUsd) setCurrency(current => current === 'EUR' ? null : current)
      setDeliverySettings(settings)
      setDeliveryLoadFailed(false)
      return settings
    } catch (error) {
      console.error('Error loading delivery prices:', error)
      setDeliverySettings(null)
      setDeliveryLoadFailed(true)
      return null
    }
  }, [])

  useEffect(() => {
    loadDeliverySettings()
  }, [loadDeliverySettings])

  const recipientMunicipality = municipalityName(destination?.municipality)
  const feeCents = deliverySettings && destination
    ? deliveryFeeCents(deliverySettings, destination.municipality)
    : null
  const pricing = currency && rates && pricingFor(currency, rates, paymentLocation ?? 'abroad')
  const lines = cart.items.map(({ product, quantity, variantId }) => {
    const cents = Math.round(product.price * 100)
    const variant = findVariant(product, variantId)
    return {
      key: cartLineKey(product.id, variantId),
      title: variant ? `${product.title} (${variantText(variant.name, locale)})` : product.title,
      quantity,
      price: pricing ? pricing.convert(cents) : cents,
    }
  })
  const subtotal = lines.reduce((sum, item) => sum + item.price * item.quantity, 0)
  // No tax or total until the buyer says where they pay from.
  const amounts = paymentLocation && pricing ? pricing.totals(subtotal, feeCents ?? 0) : null
  // The tax for paying from abroad: one rate once the currency is chosen (or when both match).
  const abroadTax = rates && [...new Set((currency ? [currency] : currencies).map(code => rates.taxBps[code]))]
    .map(bps => `${bps / 100}%`).join(' / ')
  const money = (cents: number) => formatPrice(cents / 100, 'en-US', currency ?? 'USD')
  const validPrices = lines.every(line => line.price > 0)
  // Why the order can't be sent yet, if it can't (shown under the summary).
  const deliveryProblem = !destination
    ? null
    : !recipientMunicipality
      ? t('deliveryMissingMunicipality')
      : deliveryLoadFailed
        ? t('deliveryLoadError')
        : !deliverySettings
          ? t('deliveryLoading')
          : feeCents === null
            ? t('deliveryUnavailable', { municipality: recipientMunicipality })
            : null

  useEffect(() => {
    const loadRecipients = async () => {
      if (!user) return
      try {
        const data = await RecipientsService.getByUserId(user.id)
        setRecipients(data)
        const defaultRecipient = data.find((r) => r.isDefault) || data[0]
        if (defaultRecipient) {
          setSelectedRecipient(defaultRecipient)
        }
      } catch (error) {
        console.error('Error loading recipients:', error)
      } finally {
        setLoadingRecipients(false)
      }
    }

    loadRecipients()
  }, [user])

  // Refresh prices/stock before ordering, so the order the buyer sends matches
  // what the server records.
  useEffect(() => {
    if (!cartReady) return
    let cancelled = false
    syncWithCatalog()
      .then((changed) => {
        if (changed && !cancelled) toast.info(t('cartUpdated'))
      })
      .catch((error) => console.error('Error refreshing cart:', error))
      .finally(() => {
        if (!cancelled) setCatalogSynced(true)
      })
    return () => {
      cancelled = true
    }
  }, [cartReady, syncWithCatalog, t])

  /** POST the order: to /api/orders with the buyer's token, or to /api/orders/guest with the recipient. */
  const submitOrder = async (body: Record<string, unknown>) => {
    if (isGuest) {
      return fetch('/api/orders/guest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...body, recipient: guestRecipient }),
      })
    }
    const token = await auth.currentUser!.getIdToken()
    return fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ ...body, recipientId: selectedRecipient!.id }),
    })
  }

  const handleSendOrder = async () => {
    if (!destination) {
      toast.error(t('selectAddressError'))
      return
    }
    if ((!isGuest && !auth.currentUser) || !currency || !paymentLocation || !amounts || !validPrices || feeCents === null) return
    // Open the tab synchronously in the click handler: browsers block
    // window.open() calls made after an await.
    const whatsappTab = window.open('', '_blank')
    setLoading(true)
    try {
      const response = await submitOrder({
        locale,
        currency,
        paymentLocation,
        items: cart.items.map(({ product, quantity, variantId }) =>
          variantId ? { productId: product.id, variantId, quantity } : { productId: product.id, quantity }),
        expectedTotalCents: amounts.total,
      })
      const data = await response.json().catch(() => ({}))
      const order = data.order as WhatsAppOrder | undefined
      if (!response.ok || !order?.id) {
        whatsappTab?.close()
        if (CART_ERRORS.has(data.code)) {
          // Either product prices or the delivery price changed: refresh both.
          const [, settings] = await Promise.all([
            syncWithCatalog().catch((error) => console.error('Error refreshing cart:', error)),
            loadDeliverySettings(),
          ])
          const newFee = settings && deliveryFeeCents(settings, destination.municipality)
          toast.warning(newFee !== feeCents ? t('deliveryChanged') : t('cartUpdated'))
        } else if (DELIVERY_ERRORS.has(data.code)) {
          await loadDeliverySettings()
          toast.error(data.code === 'MUNICIPALITY_REQUIRED'
            ? t('deliveryMissingMunicipality')
            : t('deliveryUnavailable', { municipality: recipientMunicipality ?? '' }))
        } else if (data.code === 'RATE_LIMITED') {
          toast.error(t('tooManyOrders'))
        } else {
          toast.error(t('orderFailed'))
        }
        return
      }

      // If the browser blocked the new tab, the order page offers the same
      // WhatsApp button.
      if (whatsappTab) {
        whatsappTab.opener = null
        whatsappTab.location.href = buildWhatsAppUrl(order)
      }
      clearCart()
      toast.success(t('orderCreated'))
      if (isGuest) setGuestOrder(order)
      else router.push(`/orders/${order.id}`)
    } catch (error) {
      console.error('Error creating order:', error)
      whatsappTab?.close()
      toast.error(t('orderFailed'))
    } finally {
      setLoading(false)
    }
  }

  if (guestOrder) {
    return (
      <Card>
        <CardContent className="space-y-4 py-8 text-center">
          <MessageCircle className="mx-auto size-10 text-emerald-600" />
          <h2 className="text-xl font-semibold">{t('guestOrderSentTitle', { id: guestOrder.id.slice(0, 8).toUpperCase() })}</h2>
          <p className="text-muted-foreground">{t('guestOrderSentDescription')}</p>
          <Button asChild size="lg" className="gap-2">
            <a href={buildWhatsAppUrl(guestOrder)} target="_blank" rel="noopener noreferrer">
              <MessageCircle className="size-4" />
              {t('openWhatsApp')}
            </a>
          </Button>
        </CardContent>
      </Card>
    )
  }

  if (cartReady && cart.items.length === 0) {
    return (
      <EmptyState
        icon={ShoppingCart}
        title={tCart('empty')}
        description={t('emptyCartDescription')}
        action={<Link href="/products"><Button>{tCart('continueShopping')}</Button></Link>}
      />
    )
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-6"
    >
      {isGuest && (
        <div className="flex flex-col gap-3 rounded-xl border bg-muted/30 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-medium">{t('guestTitle')}</p>
            <p className="text-sm text-muted-foreground">{t('guestDescription')}</p>
          </div>
          <Link href="/login?redirect=/checkout">
            <Button variant="outline" className="w-full gap-2 sm:w-auto">
              <LogIn className="h-4 w-4" />
              {t('guestSignIn')}
            </Button>
          </Link>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>{t('shippingInfo')}</CardTitle>
        </CardHeader>
        <CardContent>
          {isGuest ? (
            <GuestRecipientForm value={guestRecipient} onChange={setGuestRecipient} disabled={loading} />
          ) : (
            <RecipientSelector
              recipients={recipients}
              selectedRecipient={selectedRecipient}
              onSelect={setSelectedRecipient}
              loading={loadingRecipients}
            />
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t('orderSummary')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <fieldset disabled={loading} className="space-y-2">
            <legend className="text-sm font-medium">{t('chooseCurrency')}</legend>
            <div className="grid grid-cols-2 gap-3">
              {currencies.map(code => (
                <label key={code} className="flex cursor-pointer items-center gap-3 rounded-xl border p-3 has-checked:border-primary has-checked:bg-primary/5 has-disabled:cursor-not-allowed has-disabled:opacity-60">
                  <input type="radio" name="currency" required value={code} checked={currency === code}
                    disabled={!rates || (code === 'EUR' && !rates.eurPerUsd)}
                    onChange={() => setCurrency(code)} className="accent-primary" />
                  <strong>{code}</strong>
                </label>
              ))}
            </div>
            {rates && <p className="text-xs text-muted-foreground">
              {rates.eurPerUsd ? `1 USD = ${rates.eurPerUsd} EUR` : t('eurUnavailable')}
            </p>}
          </fieldset>
          <fieldset disabled={loading} className="space-y-2">
            <legend className="text-sm font-medium">{t('choosePaymentLocation')}</legend>
            <div className="grid grid-cols-2 gap-3">
              {paymentLocations.map(location => (
                <label key={location} className="flex cursor-pointer items-center gap-3 rounded-xl border p-3 has-checked:border-primary has-checked:bg-primary/5 has-disabled:cursor-not-allowed has-disabled:opacity-60">
                  <input type="radio" name="paymentLocation" required value={location} checked={paymentLocation === location}
                    onChange={() => setPaymentLocation(location)} className="accent-primary" />
                  <span className="flex flex-col">
                    <strong>{t(location === 'island' ? 'payFromIsland' : 'payFromAbroad')}</strong>
                    <span className="text-xs text-muted-foreground">
                      {location === 'island' ? t('noTax') : <>{tCart('tax')} {abroadTax}</>}
                    </span>
                  </span>
                </label>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">{t('productsOnly')}</p>
          </fieldset>
          <Separator />
          {lines.map((item) => (
            <div key={item.key} className="flex justify-between gap-3 text-sm">
              <span>
                {item.title} x {item.quantity}
              </span>
              <span>{money(item.price * item.quantity)}</span>
            </div>
          ))}
          <Separator />
          <div className="flex justify-between text-sm">
            <span>{tCart('subtotal')}</span>
            <span>{money(subtotal)}</span>
          </div>
          {pricing && amounts && (
            <div className="flex justify-between text-sm">
              <span>{tCart('tax')} ({pricing.taxRate}%)</span>
              <span>{money(amounts.tax)}</span>
            </div>
          )}
          {feeCents !== null && recipientMunicipality && (
            <div className="flex justify-between text-sm">
              <span>{t('deliveryTo', { municipality: recipientMunicipality })}</span>
              <span>{feeCents === 0 ? tCart('free') : money(amounts?.delivery ?? feeCents)}</span>
            </div>
          )}
          <Separator />
          <div className="flex justify-between font-bold">
            <span>{feeCents !== null ? tCart('total') : tCart('totalBeforeDelivery')}</span>
            <span aria-live="polite">{amounts && validPrices ? money(amounts.total) + ' ' + currency : t(currency ? 'choosePaymentLocation' : 'chooseCurrency')}</span>
          </div>
          {!validPrices && <p role="alert">{t('eurUnavailable')}</p>}
          {deliveryProblem && (
            <p role="status" className="text-sm text-amber-600">{deliveryProblem}</p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t('paymentMethod')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">{t('whatsappNote')}</p>
          {!catalogSynced ? (
            <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" />
              {t('checkingCart')}
            </p>
          ) : (
            <Button
              size="lg"
              className="w-full gap-2"
              onClick={handleSendOrder}
              disabled={loading || !amounts || !validPrices || !destination || feeCents === null || cart.items.length === 0}
            >
              {loading ? <Loader2 className="size-4 animate-spin" /> : <MessageCircle className="size-4" />}
              {loading ? t('creatingOrder') : t('sendWhatsApp')}
            </Button>
          )}
        </CardContent>
      </Card>
    </motion.div>
  )
}
