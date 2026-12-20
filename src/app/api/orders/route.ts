import { revalidateTag } from 'next/cache'
import { CATALOG_TAG } from '@/lib/server/catalog'
import { createPendingOrder, orderErrorResponse, orderInput, OrderError, verifiedBuyer } from './_order'

export async function POST(request: Request) {
  try {
    const uid = await verifiedBuyer(request)
    const parsed = orderInput.safeParse(await request.json().catch(() => null))
    if (!parsed.success) throw new OrderError('Invalid order details')
    const order = await createPendingOrder(uid, parsed.data)
    // Stock was reserved: refresh the store's cached copy in the background.
    revalidateTag(CATALOG_TAG, 'max')
    return Response.json({ order }, { status: 201 })
  } catch (error) {
    return orderErrorResponse(error)
  }
}
