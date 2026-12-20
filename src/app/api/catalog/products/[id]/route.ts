import { documentId } from '@/lib/validation'
import { getProduct } from '@/lib/server/catalog'
import { badRequest, catalogError, notFound } from '../../_respond'

/** One product by id: `{ product }`, or 404. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = documentId.safeParse((await params).id)
  if (!id.success) return badRequest()
  try {
    const product = await getProduct(id.data)
    return product ? Response.json({ product }) : notFound()
  } catch (error) {
    return catalogError(error)
  }
}
