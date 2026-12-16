import { formatPrice } from '@/lib/utils'
import type { Order } from '@/types'

/** Sales manager's WhatsApp number in international format, digits only: +34 641 442 089 (Spain). */
export const WHATSAPP_ORDER_NUMBER = '34641442089'

export type WhatsAppOrder = Pick<Order, 'id' | 'items' | 'recipientData' | 'subtotal' | 'tax' | 'total' | 'deliveryFee' | 'deliveryMunicipality'>

type MessageKey = 'greeting' | 'recipient' | 'phone' | 'summary' | 'subtotal' | 'tax' | 'delivery' | 'free' | 'total' | 'details'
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
    `${r.city}, ${r.state} ${r.zipCode}`.trim(),
    r.country,
    `${t('phone')}: ${r.phone}`,
    '',
    `*${t('summary')}*`,
    ...order.items.map(item => `• ${item.title} x${item.quantity} — ${formatPrice(item.price * item.quantity)}`),
    '',
    `${t('subtotal')}: ${formatPrice(order.subtotal)}`,
    // Older orders were charged tax; newer ones charge delivery instead.
    ...(order.tax > 0 ? [`${t('tax')}: ${formatPrice(order.tax)}`] : []),
    ...(typeof order.deliveryFee === 'number'
      ? [`${t('delivery', { municipality: order.deliveryMunicipality ?? '' })}: ${order.deliveryFee === 0 ? t('free') : formatPrice(order.deliveryFee)}`]
      : []),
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
