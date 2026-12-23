import { verifiedBuyer } from '@/app/api/orders/_order'
import { getOwnReview, ReviewError } from '@/lib/server/reviews'
import { documentId } from '@/lib/validation'
import { reviewErrorResponse } from '../_respond'

/**
 * `GET /api/reviews/eligibility?productId=`: may the customer review it, and
 * their current review. Any signed-in customer with a verified email may (no
 * purchase needed); `verifiedBuyer` answers 401/403 for everyone else.
 */
export async function GET(request: Request) {
  try {
    const uid = await verifiedBuyer(request)
    const productId = documentId.safeParse(new URL(request.url).searchParams.get('productId'))
    if (!productId.success) throw new ReviewError('Invalid product')
    const review = await getOwnReview(uid, productId.data)
    return Response.json({ canReview: true, review })
  } catch (error) {
    return reviewErrorResponse(error)
  }
}
