'use client'

import { useEffect, useState } from 'react'
import type { QueryDocumentSnapshot, DocumentData } from 'firebase/firestore'
import { useLocale, useTranslations } from 'next-intl'
import { BadgeCheck, Eye, EyeOff, Loader2, MessageSquare, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Link } from '@/i18n/routing'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { StarRating } from '@/components/reviews/StarRating'
import { ReviewsService } from '@/services/reviews.service'
import { ProductsService } from '@/services/products.service'
import { cn, formatDate } from '@/lib/utils'
import type { Review } from '@/types'

export default function AdminReviewsPage() {
  const t = useTranslations('admin')
  const tCommon = useTranslations('common')
  const tReviews = useTranslations('reviews')
  const locale = useLocale()
  const [reviews, setReviews] = useState<Review[]>([])
  // productId → title; null when the product no longer exists.
  const [titles, setTitles] = useState<Record<string, string | null>>({})
  const [cursor, setCursor] = useState<QueryDocumentSnapshot<DocumentData> | null>(null)
  const [hasMore, setHasMore] = useState(false)
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [toDelete, setToDelete] = useState<Review | null>(null)

  const loadPage = async (after: QueryDocumentSnapshot<DocumentData> | null) => {
    setLoading(true)
    try {
      const page = await ReviewsService.getAllForAdmin(after)
      setReviews(current => (after ? [...current, ...page.items] : page.items))
      setCursor(page.nextCursor)
      setHasMore(page.hasMore)
      const missing = [...new Set(page.items.map(review => review.productId))]
      const found = await Promise.all(missing.map(async id => [id, (await ProductsService.getById(id))?.title ?? null] as const))
      setTitles(current => ({ ...current, ...Object.fromEntries(found) }))
    } catch (error) {
      console.error('Error loading reviews:', error)
      toast.error(tCommon('error'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadPage(null)
    // Load the first page once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const toggleHidden = async (review: Review) => {
    setBusyId(review.id)
    try {
      await ReviewsService.setHidden(review.id, !review.hidden)
      setReviews(current => current.map(r => (r.id === review.id ? { ...r, hidden: !review.hidden } : r)))
      toast.success(t('reviewUpdated'))
    } catch (error) {
      console.error('Error updating review:', error)
      toast.error(tCommon('error'))
    } finally {
      setBusyId(null)
    }
  }

  const confirmDelete = async () => {
    if (!toDelete) return
    setBusyId(toDelete.id)
    try {
      await ReviewsService.adminDelete(toDelete.id)
      setReviews(current => current.filter(r => r.id !== toDelete.id))
      toast.success(t('reviewDeleted'))
      setToDelete(null)
    } catch (error) {
      console.error('Error deleting review:', error)
      toast.error(tCommon('error'))
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-light tracking-tight">{t('manageReviews')}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t('reviewsSubtitle')}</p>
      </div>

      {!loading && reviews.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed bg-card py-20 text-center">
          <MessageSquare className="mb-4 h-10 w-10 text-muted-foreground/40" />
          <p className="text-sm text-muted-foreground">{t('noReviews')}</p>
        </div>
      ) : (
        <ul className="divide-y rounded-2xl border bg-card">
          {reviews.map(review => {
            const title = titles[review.productId]
            return (
              <li key={review.id} className={cn('flex flex-col gap-3 p-5 sm:flex-row sm:items-start', review.hidden && 'bg-muted/40')}>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    {title === null ? (
                      <span className="text-sm text-muted-foreground">{t('unknownProduct')}</span>
                    ) : (
                      <Link href={`/products/${review.productId}`} className="text-sm font-medium hover:underline">
                        {title ?? '…'}
                      </Link>
                    )}
                    {review.verifiedPurchase ? (
                      <Badge variant="outline" className="gap-1 border-emerald-600/30 text-emerald-600">
                        <BadgeCheck className="h-3 w-3" />
                        {tReviews('verified')}
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="text-muted-foreground">{t('reviewNotPurchased')}</Badge>
                    )}
                    {review.hidden && <Badge variant="secondary">{t('reviewHidden')}</Badge>}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                    <StarRating value={review.rating} size="sm" />
                    <span>{review.authorName || tReviews('anonymous')}</span>
                    <span className="text-xs text-muted-foreground">{formatDate(review.createdAt, locale)}</span>
                  </div>
                  {review.comment && (
                    <p className="whitespace-pre-line break-words text-sm text-muted-foreground">{review.comment}</p>
                  )}
                </div>
                <div className="flex shrink-0 gap-2">
                  <Button variant="outline" size="sm" className="gap-1.5" disabled={busyId === review.id} onClick={() => toggleHidden(review)}>
                    {review.hidden ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                    {review.hidden ? t('showReview') : t('hideReview')}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-1.5 text-destructive"
                    disabled={busyId === review.id}
                    onClick={() => setToDelete(review)}
                    aria-label={t('deleteReview')}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      {loading && <Loader2 className="mx-auto h-6 w-6 animate-spin text-muted-foreground" />}
      {!loading && hasMore && (
        <Button variant="outline" className="w-full" onClick={() => loadPage(cursor)}>
          {t('loadMoreReviews')}
        </Button>
      )}

      <AlertDialog open={!!toDelete} onOpenChange={open => !open && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('deleteReview')}</AlertDialogTitle>
            <AlertDialogDescription>{t('deleteReviewConfirm')}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{tCommon('cancel')}</AlertDialogCancel>
            <AlertDialogAction
              onClick={event => { event.preventDefault(); confirmDelete() }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {tCommon('delete')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
