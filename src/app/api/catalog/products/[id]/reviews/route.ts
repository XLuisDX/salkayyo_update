import { documentId } from '@/lib/validation'
import { getProductReviews, getReviewDistribution } from '@/lib/server/catalog'
import { badRequest, catalogError } from '../../../_respond'

/**
 * Visible reviews of a product:
 * - `?summary=1`   → `{ distribution }` count per star (5…1)
 * - `?after=<id>`  → `{ items, nextCursor, hasMore }` the page after that review
 * - otherwise      → the first page
 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = documentId.safeParse((await params).id)
  const query = new URL(request.url).searchParams
  const afterParam = query.get('after')
  const after = afterParam === null ? null : documentId.safeParse(afterParam)
  if (!id.success || (after && !after.success)) return badRequest()

  try {
    if (query.get('summary') === '1') {
      return Response.json({ distribution: await getReviewDistribution(id.data) })
    }
    return Response.json(await getProductReviews(id.data, after?.data ?? null))
  } catch (error) {
    return catalogError(error)
  }
}
