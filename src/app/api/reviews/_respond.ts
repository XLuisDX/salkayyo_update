import { OrderError } from '@/app/api/orders/_order'
import { ReviewError } from '@/lib/server/reviews'

/** Known errors keep their status and code; anything else is logged and hidden. */
export function reviewErrorResponse(error: unknown) {
  if (error instanceof ReviewError || error instanceof OrderError) {
    return Response.json({ error: error.message, code: error.code }, { status: error.status })
  }
  console.error('Review request failed', error)
  return Response.json({ error: 'Reviews are temporarily unavailable' }, { status: 502 })
}
