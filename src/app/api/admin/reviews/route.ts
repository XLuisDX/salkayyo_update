import { z } from 'zod'
import { reviewErrorResponse, reviewsChanged } from '@/app/api/reviews/_respond'
import { verifiedAdmin } from '@/lib/server/admin-auth'
import { deleteReview, ReviewError, setReviewHidden } from '@/lib/server/reviews'
import { documentId } from '@/lib/validation'

const forbidden = () => Response.json({ error: 'Admin access required' }, { status: 403 })
const visibilityInput = z.object({ id: documentId, hidden: z.boolean() })

/** Hide a review from the store, or show it again: body `{ id, hidden }`. */
export async function PATCH(request: Request) {
  if (!(await verifiedAdmin(request))) return forbidden()
  try {
    const parsed = visibilityInput.safeParse(await request.json().catch(() => null))
    if (!parsed.success) throw new ReviewError('Invalid request')
    await setReviewHidden(parsed.data.id, parsed.data.hidden)
    reviewsChanged()
    return Response.json({ success: true })
  } catch (error) {
    return reviewErrorResponse(error)
  }
}

/** Delete any review: `DELETE /api/admin/reviews?id=`. */
export async function DELETE(request: Request) {
  if (!(await verifiedAdmin(request))) return forbidden()
  try {
    const id = documentId.safeParse(new URL(request.url).searchParams.get('id'))
    if (!id.success) throw new ReviewError('Invalid review')
    await deleteReview(id.data)
    reviewsChanged()
    return Response.json({ success: true })
  } catch (error) {
    return reviewErrorResponse(error)
  }
}
