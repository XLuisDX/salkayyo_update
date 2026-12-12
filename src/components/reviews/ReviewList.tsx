'use client'

import { useEffect, useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { BadgeCheck, Loader2 } from 'lucide-react'
import type { QueryDocumentSnapshot, DocumentData } from 'firebase/firestore'
import { Button } from '@/components/ui/button'
import { StarRating } from '@/components/reviews/StarRating'
import { ReviewsService } from '@/services/reviews.service'
import { formatDate } from '@/lib/utils'
import type { Review } from '@/types'

interface ReviewListProps {
  productId: string
  /** Change it to reload from the first page (e.g. after the customer saves a review). */
  refreshKey?: number
}

export function ReviewList({ productId, refreshKey = 0 }: ReviewListProps) {
  const t = useTranslations('reviews')
  const locale = useLocale()
  const [reviews, setReviews] = useState<Review[]>([])
  const [cursor, setCursor] = useState<QueryDocumentSnapshot<DocumentData> | null>(null)
  const [hasMore, setHasMore] = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    ReviewsService.getForProduct(productId)
      .then(page => {
        if (cancelled) return
        setReviews(page.items)
        setCursor(page.nextCursor)
        setHasMore(page.hasMore)
      })
      .catch(error => console.error('Error loading reviews:', error))
      .finally(() => !cancelled && setLoading(false))
    return () => { cancelled = true }
  }, [productId, refreshKey])

  const loadMore = async () => {
    setLoading(true)
    try {
      const page = await ReviewsService.getForProduct(productId, cursor)
      setReviews(current => [...current, ...page.items])
      setCursor(page.nextCursor)
      setHasMore(page.hasMore)
    } catch (error) {
      console.error('Error loading reviews:', error)
    } finally {
      setLoading(false)
    }
  }

  if (!loading && reviews.length === 0) {
    return <p className="text-muted-foreground">{t('empty')}</p>
  }

  return (
    <div className="space-y-6">
      <ul className="divide-y">
        {reviews.map(review => (
          <li key={review.id} className="py-4 first:pt-0">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="font-medium">{review.authorName || t('anonymous')}</span>
              <StarRating value={review.rating} size="sm" />
              <span className="text-xs text-muted-foreground">{formatDate(review.createdAt, locale)}</span>
            </div>
            <p className="mt-1 flex items-center gap-1 text-xs text-emerald-600">
              <BadgeCheck className="h-3.5 w-3.5" />
              {t('verified')}
            </p>
            {review.comment && (
              <p className="mt-2 whitespace-pre-line text-sm text-muted-foreground">{review.comment}</p>
            )}
          </li>
        ))}
      </ul>
      {loading && <Loader2 className="mx-auto h-5 w-5 animate-spin text-muted-foreground" />}
      {!loading && hasMore && (
        <Button variant="outline" onClick={loadMore} className="w-full">
          {t('loadMore')}
        </Button>
      )}
    </div>
  )
}
