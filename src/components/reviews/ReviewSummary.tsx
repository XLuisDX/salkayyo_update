'use client'

import { useLocale, useTranslations } from 'next-intl'
import { StarRating } from '@/components/reviews/StarRating'

interface ReviewSummaryProps {
  average: number
  count: number
  /** Visible reviews per star (1–5); bars are hidden until it loads. */
  distribution: Record<number, number> | null
}

export function ReviewSummary({ average, count, distribution }: ReviewSummaryProps) {
  const t = useTranslations('reviews')
  const locale = useLocale()
  const total = distribution ? Object.values(distribution).reduce((a, b) => a + b, 0) : 0

  return (
    <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
      <div className="text-center sm:w-40">
        <p className="text-4xl font-bold">{average.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}</p>
        <StarRating value={average} className="justify-center my-1" />
        <p className="text-sm text-muted-foreground">{t('count', { count })}</p>
      </div>
      {distribution && total > 0 && (
        <div className="flex-1 space-y-1.5">
          {[5, 4, 3, 2, 1].map(star => {
            const amount = distribution[star] ?? 0
            return (
              <div key={star} className="flex items-center gap-3 text-sm">
                <span className="w-3 text-muted-foreground">{star}</span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full bg-amber-400" style={{ width: `${(amount / total) * 100}%` }} />
                </div>
                <span className="w-8 text-right text-muted-foreground">{amount}</span>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
