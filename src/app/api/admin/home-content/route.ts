import { revalidatePath } from 'next/cache'
import { FieldValue } from 'firebase-admin/firestore'
import { parseHomeContentInput } from '@/lib/home-content'
import { DEFAULT_HOME_STATS, DEFAULT_HOME_TEXTS } from '@/lib/home-content-defaults'
import { verifiedAdmin } from '@/lib/server/admin-auth'
import { homeContentRef } from '@/lib/server/home-content'

const forbidden = () => Response.json({ error: 'Admin access required' }, { status: 403 })

/** Current admin-edited texts plus the defaults (shown as placeholders in the form). */
export async function GET(request: Request) {
  if (!(await verifiedAdmin(request))) return forbidden()
  const stored = (await homeContentRef().get()).data()
  return Response.json({
    texts: { es: stored?.texts?.es ?? {}, en: stored?.texts?.en ?? {} },
    stats: stored?.stats ?? {},
    defaults: { texts: DEFAULT_HOME_TEXTS, stats: DEFAULT_HOME_STATS },
  })
}

export async function PUT(request: Request) {
  const uid = await verifiedAdmin(request)
  if (!uid) return forbidden()
  const content = parseHomeContentInput(await request.json().catch(() => null))
  if (!content) return Response.json({ error: 'Invalid home content' }, { status: 400 })
  await homeContentRef().set({
    ...content,
    updatedAt: FieldValue.serverTimestamp(),
    updatedBy: uid,
  })
  // The home page is statically generated per locale: regenerate it on the next visit.
  revalidatePath('/[locale]', 'page')
  return Response.json({ success: true })
}
