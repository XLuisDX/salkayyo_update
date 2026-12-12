'use client'

import { useCallback } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { getPathname } from '@/i18n/routing'
import { whatsAppOrderUrl, type WhatsAppOrder } from '@/lib/whatsapp'

/** Returns a function that builds the wa.me link for an order, in the buyer's language. */
export function useWhatsAppOrderUrl() {
  const t = useTranslations('whatsappOrder')
  const locale = useLocale()
  return useCallback((order: WhatsAppOrder) => {
    const orderUrl = window.location.origin + getPathname({ href: `/orders/${order.id}`, locale })
    return whatsAppOrderUrl(order, orderUrl, (key, values) => t(key, values))
  }, [t, locale])
}
