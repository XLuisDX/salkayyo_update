import { formatPrice } from '@/lib/utils'
import { orderItemLabel } from '@/lib/variants'
import type { Order } from '@/types'

/** Sales manager's WhatsApp number in international format, digits only: +34 697 204 187 (Spain). */
export const WHATSAPP_ORDER_NUMBER = '34697204187'

export type WhatsAppOrder = Pick<Order, 'currency' | 'paymentLocation' | 'taxRate' | 'id' | 'items' | 'recipientData' | 'subtotal' | 'tax' | 'total' | 'deliveryFee' | 'deliveryMunicipality'>

type MessageKey = 'greeting' | 'recipient' | 'phone' | 'summary' | 'subtotal' | 'tax' | 'delivery' | 'free' | 'total' | 'paymentLocation' | 'details'
type Translate = (key: MessageKey, values?: Record<string, string>) => string

/**
 * Builds the wa.me link that opens WhatsApp with the order already written,
 * addressed to the sales manager. `t` comes from the `whatsappOrder` messages.
 */
export function whatsAppOrderUrl(order: WhatsAppOrder, orderUrl: string, t: Translate): string {
  const money = (value: number) => formatPrice(value, 'en-US', order.currency)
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
    ...order.items.map(item => `• ${orderItemLabel(item)} x${item.quantity} — ${money(item.price * item.quantity)}`),
    '',
    `${t('subtotal')}: ${money(order.subtotal)}`,
    ...(order.tax > 0 ? [`${t('tax')}${order.taxRate != null ? ` (${order.taxRate}%)` : ''}: ${money(order.tax)}`] : []),
    ...(typeof order.deliveryFee === 'number'
      ? [`${t('delivery', { municipality: order.deliveryMunicipality ?? '' })}: ${order.deliveryFee === 0 ? t('free') : money(order.deliveryFee)}`]
      : []),
    `*${t('total')}: ${money(order.total)}${order.currency ? ' ' + order.currency : ''}*`,
    ...(order.paymentLocation ? [t('paymentLocation', { location: order.paymentLocation })] : []),
    '',
    `${t('details')}: ${orderUrl}`,
  ].join('\n')
  return `https://wa.me/${WHATSAPP_ORDER_NUMBER}?text=${encodeURIComponent(text)}`
}

/** Display name for an order's payment method ("whatsapp" → "WhatsApp"). */
export function paymentMethodLabel(method?: string): string {
  return method === 'whatsapp' ? 'WhatsApp' : method || '—'
}
