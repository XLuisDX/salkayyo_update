'use client'

import { Star } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { cn } from '@/lib/utils'

interface StarRatingProps {
  value: number
  size?: 'sm' | 'md' | 'lg'
  /** When set, the stars become a 1–5 picker. */
  onChange?: (value: number) => void
  className?: string
}

const sizes = { sm: 'h-3.5 w-3.5', md: 'h-4 w-4', lg: 'h-7 w-7' }

/** Read-only stars (partial fill for averages like 4.3) or an accessible 1–5 picker. */
export function StarRating({ value, size = 'md', onChange, className }: StarRatingProps) {
  const t = useTranslations('reviews')
  const icon = sizes[size]

  if (onChange) {
    return (
      <div role="radiogroup" aria-label={t('ratingLabel')} className={cn('flex gap-1', className)}>
        {[1, 2, 3, 4, 5].map(star => (
          <button
            key={star}
            type="button"
            role="radio"
            aria-checked={value === star}
            aria-label={t('starsLabel', { value: star })}
            onClick={() => onChange(star)}
            className="rounded p-0.5 transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Star className={cn(icon, star <= value ? 'fill-amber-400 text-amber-400' : 'text-muted-foreground/40')} />
          </button>
        ))}
      </div>
    )
  }

  return (
    <div role="img" aria-label={t('starsLabel', { value })} className={cn('flex gap-0.5', className)}>
      {[1, 2, 3, 4, 5].map(star => {
        const fill = Math.max(0, Math.min(1, value - (star - 1)))
        return (
          <span key={star} className={cn('relative inline-block', icon)}>
            <Star className={cn(icon, 'absolute inset-0 text-muted-foreground/30')} />
            <span className="absolute inset-0 overflow-hidden" style={{ width: `${fill * 100}%` }}>
              <Star className={cn(icon, 'fill-amber-400 text-amber-400')} />
            </span>
          </span>
        )
      })}
    </div>
  )
}
