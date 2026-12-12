import { getAdminAuth, getAdminDb } from '@/firebase/admin'

/**
 * Returns the caller's uid if the request carries a valid Firebase ID token for
 * a user whose `users/{uid}` profile has role "admin"; otherwise null.
 * The role check matches `isAdmin()` in firestore.rules.
 */
export async function verifiedAdmin(request: Request): Promise<string | null> {
  const token = request.headers.get('authorization')?.match(/^Bearer (\S+)$/i)?.[1]
  if (!token) return null
  const caller = await getAdminAuth().verifyIdToken(token, true).catch(() => null)
  if (!caller) return null
  const profile = await getAdminDb().collection('users').doc(caller.uid).get()
  return profile.data()?.role === 'admin' ? caller.uid : null
}
