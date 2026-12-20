import { revalidateTag } from 'next/cache'
import { CATALOG_TAG } from '@/lib/server/catalog'
import { clientIp, takeRateLimit } from '@/lib/server/rate-limit'
import { createGuestOrder, guestOrderInput, orderErrorResponse, OrderError } from '../_order'

/**
 * Guest orders per IP address and hour. Generous on purpose: in Cuba many
 * people share one public IP (carrier-grade NAT), so a low limit would block
 * real customers. It only stops someone flooding the admin with fake orders.
 */
const GUEST_ORDERS_PER_HOUR = 20
const HOUR = 60 * 60 * 1000

/** Checkout without an account: the recipient comes in the request body. */
export async function POST(request: Request) {
  try {
    const parsed = guestOrderInput.safeParse(await request.json().catch(() => null))
    if (!parsed.success) throw new OrderError('Invalid order details')
    if (!(await takeRateLimit(`guest-order:${clientIp(request)}`, GUEST_ORDERS_PER_HOUR, HOUR))) {
      throw new OrderError('Too many orders, try again later', 429, 'RATE_LIMITED')
    }
    const order = await createGuestOrder(parsed.data)
    // Stock was reserved: refresh the store's cached copy in the background.
    revalidateTag(CATALOG_TAG, 'max')
    return Response.json({ order }, { status: 201 })
  } catch (error) {
    return orderErrorResponse(error)
  }
}
