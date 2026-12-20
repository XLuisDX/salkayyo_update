import { createHash } from 'node:crypto'
import { getAdminDb } from '@/firebase/admin'

/**
 * Fixed-window counter in Firestore (`rateLimits/{hash}`, server-only: the
 * rules deny every client). Returns false once `key` has been used `limit`
 * times in the current window. Keys are hashed, so no IP address is stored.
 *
 * Old windows are left behind; a Firestore TTL policy on `expiresAt` can
 * clean them up (optional, they are tiny).
 */
export async function takeRateLimit(key: string, limit: number, windowMs: number): Promise<boolean> {
  const window = Math.floor(Date.now() / windowMs)
  const id = createHash('sha256').update(`${key}|${window}`).digest('hex')
  const ref = getAdminDb().collection('rateLimits').doc(id)
  return getAdminDb().runTransaction(async (transaction) => {
    const count = Number((await transaction.get(ref)).data()?.count) || 0
    if (count >= limit) return false
    transaction.set(ref, { count: count + 1, expiresAt: new Date((window + 1) * windowMs) })
    return true
  })
}

/** The caller's IP as reported by the hosting proxy (Vercel sets both headers). */
export function clientIp(request: Request): string {
  return request.headers.get('x-real-ip')
    ?? request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
    ?? 'unknown'
}
