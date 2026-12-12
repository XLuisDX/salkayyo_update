'use client'

import { useState, useEffect } from 'react'
import { useTranslations } from 'next-intl'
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
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { formatPrice } from '@/lib/utils'
import type { WhatsAppOrder } from '@/lib/whatsapp'
import { useWhatsAppOrderUrl } from '@/hooks/useWhatsAppOrderUrl'
import { toast } from 'sonner'
import { RecipientSelector } from './RecipientSelector'

/** Server error codes that mean "the cart no longer matches the catalog". */
const CART_ERRORS = new Set(['CART_CHANGED', 'OUT_OF_STOCK'])

export function CheckoutForm() {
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
    if (!auth.currentUser) return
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
          recipientId: selectedRecipient.id,
          items: cart.items.map(({ product, quantity }) => ({ productId: product.id, quantity })),
          expectedTotalCents: Math.round(cart.total * 100),
        }),
      })
      const data = await response.json().catch(() => ({}))
      const order = data.order as WhatsAppOrder | undefined
      if (!response.ok || !order?.id) {
        whatsappTab?.close()
        if (CART_ERRORS.has(data.code)) {
          await syncWithCatalog().catch((error) => console.error('Error refreshing cart:', error))
          toast.warning(t('cartUpdated'))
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
          {cart.items.map((item) => (
            <div key={item.product.id} className="flex justify-between text-sm">
              <span>
                {item.product.title} x {item.quantity}
              </span>
              <span>{formatPrice(item.product.price * item.quantity)}</span>
            </div>
          ))}
          <Separator />
          <div className="flex justify-between text-sm">
            <span>{tCart('subtotal')}</span>
            <span>{formatPrice(cart.subtotal)}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span>{tCart('tax')}</span>
            <span>{formatPrice(cart.tax)}</span>
          </div>
          <Separator />
          <div className="flex justify-between font-bold">
            <span>{tCart('total')}</span>
            <span>{formatPrice(cart.total)}</span>
          </div>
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
              disabled={loading || !selectedRecipient || cart.items.length === 0}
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
