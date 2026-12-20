import { revalidateTag } from 'next/cache'
import { verifiedAdmin } from '@/lib/server/admin-auth'
import { CATALOG_TAG } from '@/lib/server/catalog'

/**
 * Called by the admin panel after it changes products or categories in
 * Firestore: drops the server's cached catalog (and the store pages built from
 * it) so the next visitor already sees the change.
 */
export async function POST(request: Request) {
  if (!(await verifiedAdmin(request))) {
    return Response.json({ error: 'Admin access required' }, { status: 403 })
  }
  revalidateTag(CATALOG_TAG, { expire: 0 })
  return Response.json({ success: true })
}
