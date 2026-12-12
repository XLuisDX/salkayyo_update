import { formatPrice } from '@/lib/utils'
import type { Order } from '@/types'

/** Sales manager's WhatsApp number in international format, digits only: +53 5 2514706 (Cuba). */
export const WHATSAPP_ORDER_NUMBER = '5352514706'

export type WhatsAppOrder = Pick<Order, 'id' | 'items' | 'recipientData' | 'subtotal' | 'tax' | 'total'>

type MessageKey = 'greeting' | 'recipient' | 'phone' | 'summary' | 'subtotal' | 'tax' | 'total' | 'details'
type Translate = (key: MessageKey, values?: Record<string, string>) => string

/**
 * Builds the wa.me link that opens WhatsApp with the order already written,
 * addressed to the sales manager. `t` comes from the `whatsappOrder` messages.
 */
export function whatsAppOrderUrl(order: WhatsAppOrder, orderUrl: string, t: Translate): string {
  const r = order.recipientData
  const text = [
    t('greeting', { id: order.id.slice(0, 8) }),
    '',
    `*${t('recipient')}*`,
    r.fullName,
    r.address,
    `${r.city}, ${r.state} ${r.zipCode}`,
    r.country,
    `${t('phone')}: ${r.phone}`,
    '',
    `*${t('summary')}*`,
    ...order.items.map(item => `• ${item.title} x${item.quantity} — ${formatPrice(item.price * item.quantity)}`),
    '',
    `${t('subtotal')}: ${formatPrice(order.subtotal)}`,
    `${t('tax')}: ${formatPrice(order.tax)}`,
    `*${t('total')}: ${formatPrice(order.total)}*`,
    '',
    `${t('details')}: ${orderUrl}`,
  ].join('\n')
  return `https://wa.me/${WHATSAPP_ORDER_NUMBER}?text=${encodeURIComponent(text)}`
}

/** Display name for an order's payment method ("whatsapp" → "WhatsApp"). */
export function paymentMethodLabel(method?: string): string {
  return method === 'whatsapp' ? 'WhatsApp' : method || '—'
}
