'use client'

import { useEffect, useState } from 'react'
import { useTranslations } from 'next-intl'
import { Loader2, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { StarRating } from '@/components/reviews/StarRating'
import { REVIEW_COMMENT_MAX } from '@/lib/reviews'
import { ReviewRequestError, ReviewsService, type ReviewEligibility } from '@/services/reviews.service'
import type { Review } from '@/types'

interface ReviewFormProps {
  productId: string
  productTitle?: string
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Called with the saved review, or null after the customer deletes it. */
  onSaved?: (review: Review | null) => void
}

/** Dialog to write, edit or delete the signed-in customer's review of one product. */
export function ReviewForm({ productId, productTitle, open, onOpenChange, onSaved }: ReviewFormProps) {
  const t = useTranslations('reviews')
  const [eligibility, setEligibility] = useState<ReviewEligibility | null>(null)
  // Set when the check itself failed (network, session): not the same as "not a buyer".
  const [loadFailed, setLoadFailed] = useState(false)
  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState('')
  const [busy, setBusy] = useState(false)
  const [showRatingError, setShowRatingError] = useState(false)

  useEffect(() => {
    if (!open) return
    let cancelled = false
    setEligibility(null)
    setLoadFailed(false)
    setShowRatingError(false)
    ReviewsService.getEligibility(productId)
      .then(result => {
        if (cancelled) return
        setEligibility(result)
        setRating(result.review?.rating ?? 0)
        setComment(result.review?.comment ?? '')
      })
      .catch(error => {
        console.error('Error checking review eligibility:', error)
        if (!cancelled) setLoadFailed(true)
      })
    return () => { cancelled = true }
  }, [open, productId])

  const existing = eligibility?.review ?? null

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (rating < 1) {
      setShowRatingError(true)
      return
    }
    setBusy(true)
    try {
      const review = await ReviewsService.save({ productId, rating, comment })
      toast.success(t('saved'))
      onSaved?.(review)
      onOpenChange(false)
    } catch (error) {
      console.error('Error saving review:', error)
      toast.error(error instanceof ReviewRequestError && error.code === 'NOT_PURCHASED' ? t('notPurchased') : t('error'))
    } finally {
      setBusy(false)
    }
  }

  const handleDelete = async () => {
    setBusy(true)
    try {
      await ReviewsService.remove(productId)
      toast.success(t('deleted'))
      onSaved?.(null)
      onOpenChange(false)
    } catch (error) {
      console.error('Error deleting review:', error)
      toast.error(t('error'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{existing ? t('edit') : t('formTitle')}</DialogTitle>
          {productTitle && <DialogDescription>{productTitle}</DialogDescription>}
        </DialogHeader>

        {loadFailed ? (
          <p className="py-4 text-sm text-muted-foreground">{t('loadError')}</p>
        ) : !eligibility ? (
          <Loader2 className="mx-auto my-8 h-6 w-6 animate-spin text-muted-foreground" />
        ) : !eligibility.canReview && !existing ? (
          <p className="py-4 text-sm text-muted-foreground">{t('notPurchased')}</p>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            {existing?.hidden && (
              <p className="rounded-lg bg-amber-500/10 p-3 text-sm text-amber-700 dark:text-amber-400">{t('hiddenNote')}</p>
            )}
            <div className="space-y-2">
              <Label>{t('ratingLabel')}</Label>
              <StarRating value={rating} size="lg" onChange={value => { setRating(value); setShowRatingError(false) }} />
              {showRatingError && <p className="text-sm text-destructive">{t('ratingRequired')}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="review-comment">{t('commentLabel')}</Label>
              <Textarea
                id="review-comment"
                value={comment}
                maxLength={REVIEW_COMMENT_MAX}
                onChange={event => setComment(event.target.value)}
                placeholder={t('commentPlaceholder')}
                rows={5}
              />
              <p className="text-right text-xs text-muted-foreground">{comment.length}/{REVIEW_COMMENT_MAX}</p>
            </div>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
              {existing ? (
                <Button type="button" variant="ghost" onClick={handleDelete} disabled={busy} className="gap-2 text-destructive">
                  <Trash2 className="h-4 w-4" />
                  {t('delete')}
                </Button>
              ) : <span />}
              <Button type="submit" disabled={busy} className="gap-2">
                {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                {existing ? t('update') : t('submit')}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}
