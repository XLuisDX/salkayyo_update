import { z } from 'zod'
import { FieldValue } from 'firebase-admin/firestore'
import { getAdminDb } from '@/firebase/admin'
import { DELIVERY_SETTINGS_DOC } from '@/lib/delivery'
import { verifiedAdmin } from '@/lib/server/admin-auth'
import { deliverySettingsInput } from '@/lib/validation'

const forbidden = () => Response.json({ error: 'Admin access required' }, { status: 403 })
const settingsRef = () => getAdminDb().collection(DELIVERY_SETTINGS_DOC.collection).doc(DELIVERY_SETTINGS_DOC.id)

const basisPoints = z.number().int().min(0).max(10_000)
const pricingInput = z.object({
  taxBps: z.object({ USD: basisPoints, EUR: basisPoints }),
  eurPerUsd: z.number().min(0.000001).refine(rate =>
    Number.isSafeInteger(Math.round(rate * 1e6)) && Math.round(rate * 1e6) / 1e6 === rate
  ).nullable(),
})

export async function PUT(request: Request) {
  const uid = await verifiedAdmin(request)
  if (!uid) return forbidden()
  const body = await request.json().catch(() => null)
  const parsed = deliverySettingsInput.safeParse(body?.municipalities)
  const pricing = pricingInput.safeParse(body?.pricing)
  if (!pricing.success) return Response.json({ error: 'Invalid pricing' }, { status: 400 })
  if (!parsed.success) return Response.json({ error: 'Invalid delivery settings' }, { status: 400 })
  await settingsRef().set({
    municipalities: parsed.data,
    pricing: pricing.data,
    updatedAt: FieldValue.serverTimestamp(),
    updatedBy: uid,
  })
  return Response.json({ success: true })
}
