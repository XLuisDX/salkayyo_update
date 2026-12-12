'use client'

import { useTranslations } from 'next-intl'
import { AlertTriangle } from 'lucide-react'
import { Link } from '@/i18n/routing'
import { DELIVERY_PROVINCE, municipalityName } from '@/lib/delivery'
import { cn } from '@/lib/utils'
import type { ReturnPath } from '@/lib/return-to'
import type { Recipient } from '@/types'

interface RecipientAddressProps {
  recipient: Recipient
  className?: string
  /** Page to come back to after completing the address (e.g. the checkout). */
  returnTo?: ReturnPath
}

/**
 * Address lines of a saved recipient. Recipients saved before delivery fees have
 * no municipality: they show their old address plus a link to complete it,
 * since orders need the municipality to price delivery.
 */
export function RecipientAddress({ recipient, className, returnTo }: RecipientAddressProps) {
  const t = useTranslations('recipients')
  const municipality = municipalityName(recipient.municipality)

  return (
    <div className={cn('text-muted-foreground', className)}>
      <p>{recipient.address}</p>
      {municipality ? (
        <p>{municipality}, {DELIVERY_PROVINCE}</p>
      ) : (
        <>
          <p>{[recipient.city, recipient.state, recipient.zipCode].filter(Boolean).join(', ')}</p>
          <p>{recipient.country}</p>
          <Link
            href={returnTo ? `/recipients/${recipient.id}?returnTo=${returnTo}` : `/recipients/${recipient.id}`}
            onClick={event => event.stopPropagation()}
            className="mt-1 inline-flex items-center gap-1.5 text-sm font-medium text-amber-600 hover:underline"
          >
            <AlertTriangle className="h-3.5 w-3.5" />
            {t('missingMunicipality')} · {t('completeAddress')}
          </Link>
        </>
      )}
    </div>
  )
}
