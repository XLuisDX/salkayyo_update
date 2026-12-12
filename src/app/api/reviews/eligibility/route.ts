import { verifiedBuyer } from '@/app/api/orders/_order'
import { canReview, getOwnReview, ReviewError } from '@/lib/server/reviews'
import { documentId } from '@/lib/validation'
import { reviewErrorResponse } from '../_respond'

/** `GET /api/reviews/eligibility?productId=`: may the customer review it, and their current review. */
export async function GET(request: Request) {
  try {
    const uid = await verifiedBuyer(request)
    const productId = documentId.safeParse(new URL(request.url).searchParams.get('productId'))
    if (!productId.success) throw new ReviewError('Invalid product')
    const [allowed, review] = await Promise.all([canReview(uid, productId.data), getOwnReview(uid, productId.data)])
    return Response.json({ canReview: allowed, review })
  } catch (error) {
    return reviewErrorResponse(error)
  }
}
