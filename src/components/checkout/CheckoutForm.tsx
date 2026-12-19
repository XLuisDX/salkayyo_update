'use client'

import { useCallback, useState, useEffect } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { motion } from 'framer-motion'
import { Loader2, MessageCircle, ShoppingCart } from 'lucide-react'
import { useCart } from '@/context/CartContext'
import { useAuth } from '@/context/AuthContext'
import { Recipient } from '@/types'
import { auth } from '@/firebase/config'
import { Link, useRouter } from '@/i18n/routing'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/common/EmptyState'
import { RecipientsService } from '@/services/recipients.service'
import { currencies, pricingFor, type Currency, type Pricing } from '@/lib/pricing'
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

/** Server error codes that mean "the cart no longer matches the catalog". */
const CART_ERRORS = new Set(['CART_CHANGED', 'OUT_OF_STOCK'])
/** Server error codes about the recipient's delivery. */
const DELIVERY_ERRORS = new Set(['DELIVERY_UNAVAILABLE', 'MUNICIPALITY_REQUIRED'])

export function CheckoutForm() {
  const locale = useLocale()
  const t = useTranslations('checkout')
  const tCart = useTranslations('cart')
  const { cart, clearCart, isReady: cartReady, syncWithCatalog } = useCart()
  const { user } = useAuth()
  const [recipients, setRecipients] = useState<Recipient[]>([])
  const [selectedRecipient, setSelectedRecipient] = useState<Recipient | null>(null)
  const router = useRouter()
  const buildWhatsAppUrl = useWhatsAppOrderUrl()
  const [loading, setLoading] = useState(false)
  const [loadingRecipients, setLoadingRecipients] = useState(true)
  const [catalogSynced, setCatalogSynced] = useState(false)
  // null while loading; delivery prices come from Admin → Delivery.
  const [currency, setCurrency] = useState<Currency | null>(null)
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

  const recipientMunicipality = municipalityName(selectedRecipient?.municipality)
  const feeCents = deliverySettings && selectedRecipient
    ? deliveryFeeCents(deliverySettings, selectedRecipient.municipality)
    : null
  const pricing = currency && rates && pricingFor(currency, rates)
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
  const amounts = pricing?.totals(subtotal, feeCents ?? 0)
  const money = (cents: number) => formatPrice(cents / 100, 'en-US', currency ?? 'USD')
  const validPrices = lines.every(line => line.price > 0)
  // Why the order can't be sent yet, if it can't (shown under the summary).
  const deliveryProblem = !selectedRecipient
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

  const handleSendOrder = async () => {
    if (!selectedRecipient) {
      toast.error(t('selectAddressError'))
      return
    }
    if (!auth.currentUser || !currency || !amounts || !validPrices || feeCents === null) return
    // Open the tab synchronously in the click handler: browsers block
    // window.open() calls made after an await.
    const whatsappTab = window.open('', '_blank')
    setLoading(true)
    try {
      const token = await auth.currentUser.getIdToken()
      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          locale,
          currency,
          recipientId: selectedRecipient.id,
          items: cart.items.map(({ product, quantity, variantId }) =>
            variantId ? { productId: product.id, variantId, quantity } : { productId: product.id, quantity }),
          expectedTotalCents: amounts.total,
        }),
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
          const newFee = settings && deliveryFeeCents(settings, selectedRecipient.municipality)
          toast.warning(newFee !== feeCents ? t('deliveryChanged') : t('cartUpdated'))
        } else if (DELIVERY_ERRORS.has(data.code)) {
          await loadDeliverySettings()
          toast.error(data.code === 'MUNICIPALITY_REQUIRED'
            ? t('deliveryMissingMunicipality')
            : t('deliveryUnavailable', { municipality: recipientMunicipality ?? '' }))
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
      router.push(`/orders/${order.id}`)
    } catch (error) {
      console.error('Error creating order:', error)
      whatsappTab?.close()
      toast.error(t('orderFailed'))
    } finally {
      setLoading(false)
    }
  }

  if (!user) {
    return (
      <Card>
        <CardContent className="py-8 text-center">
          <p className="text-muted-foreground">{t('loginRequired')}</p>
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
      <Card>
        <CardHeader>
          <CardTitle>{t('shippingInfo')}</CardTitle>
        </CardHeader>
        <CardContent>
          <RecipientSelector
            recipients={recipients}
            selectedRecipient={selectedRecipient}
            onSelect={setSelectedRecipient}
            loading={loadingRecipients}
          />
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
                  <span className="flex flex-col">
                    <strong>{code}</strong>
                    {rates && <span className="text-xs text-muted-foreground">
                      {tCart('tax')} {rates.taxBps[code] / 100}%
                    </span>}
                  </span>
                </label>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">{t('productsOnly')}</p>
            {rates && <p className="text-xs text-muted-foreground">
              {rates.eurPerUsd ? `1 USD = ${rates.eurPerUsd} EUR` : t('eurUnavailable')}
            </p>}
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
            <span aria-live="polite">{amounts && validPrices ? money(amounts.total) + ' ' + currency : t('chooseCurrency')}</span>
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
              disabled={loading || !amounts || !validPrices || !selectedRecipient || feeCents === null || cart.items.length === 0}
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
