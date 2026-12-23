import { verifiedBuyer } from '@/app/api/orders/_order'
import { deleteOwnReview, ReviewError, upsertReview } from '@/lib/server/reviews'
import { documentId, reviewInput } from '@/lib/validation'
import { reviewErrorResponse, reviewsChanged } from './_respond'

/** Create or edit the signed-in customer's review of a product (no purchase needed). */
export async function POST(request: Request) {
  try {
    const uid = await verifiedBuyer(request)
    const parsed = reviewInput.safeParse(await request.json().catch(() => null))
    if (!parsed.success) throw new ReviewError('Invalid review')
    const review = await upsertReview(uid, parsed.data)
    reviewsChanged()
    return Response.json({ review }, { status: 201 })
  } catch (error) {
    return reviewErrorResponse(error)
  }
}

/** Delete the signed-in customer's own review: `DELETE /api/reviews?productId=`. */
export async function DELETE(request: Request) {
  try {
    const uid = await verifiedBuyer(request)
    const productId = documentId.safeParse(new URL(request.url).searchParams.get('productId'))
    if (!productId.success) throw new ReviewError('Invalid product')
    await deleteOwnReview(uid, productId.data)
    reviewsChanged()
    return Response.json({ success: true })
  } catch (error) {
    return reviewErrorResponse(error)
  }
}
