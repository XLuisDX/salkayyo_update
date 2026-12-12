import { FieldValue } from 'firebase-admin/firestore'
import { getAdminDb } from '@/firebase/admin'
import { DELIVERY_SETTINGS_DOC } from '@/lib/delivery'
import { verifiedAdmin } from '@/lib/server/admin-auth'
import { deliverySettingsInput } from '@/lib/validation'

const forbidden = () => Response.json({ error: 'Admin access required' }, { status: 403 })
const settingsRef = () => getAdminDb().collection(DELIVERY_SETTINGS_DOC.collection).doc(DELIVERY_SETTINGS_DOC.id)

/** Replace every municipality's delivery settings: body `{ municipalities: { [id]: { enabled, priceCents } } }`. */
export async function PUT(request: Request) {
  const uid = await verifiedAdmin(request)
  if (!uid) return forbidden()
  const body = await request.json().catch(() => null)
  const parsed = deliverySettingsInput.safeParse(body?.municipalities)
  if (!parsed.success) return Response.json({ error: 'Invalid delivery settings' }, { status: 400 })
  await settingsRef().set({
    municipalities: parsed.data,
    updatedAt: FieldValue.serverTimestamp(),
    updatedBy: uid,
  })
  return Response.json({ success: true })
}
