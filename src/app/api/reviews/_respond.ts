import { OrderError } from '@/app/api/orders/_order'
import { revalidateTag } from 'next/cache'
import { ReviewError } from '@/lib/server/reviews'
import { CATALOG_TAG, REVIEWS_TAG } from '@/lib/server/catalog'

/**
 * A review was added, edited, hidden or removed: drop the cached reviews and
 * the cached products (their rating average/count changed) so the author sees
 * the change on their next read.
 */
export function reviewsChanged() {
  revalidateTag(REVIEWS_TAG, { expire: 0 })
  revalidateTag(CATALOG_TAG, { expire: 0 })
}

/** Known errors keep their status and code; anything else is logged and hidden. */
export function reviewErrorResponse(error: unknown) {
  if (error instanceof ReviewError || error instanceof OrderError) {
    return Response.json({ error: error.message, code: error.code }, { status: error.status })
  }
  console.error('Review request failed', error)
  return Response.json({ error: 'Reviews are temporarily unavailable' }, { status: 502 })
}
