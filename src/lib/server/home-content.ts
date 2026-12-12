import { getAdminDb } from '@/firebase/admin'

export const HOME_CONTENT_DOC = { collection: 'settings', id: 'homeContent' } as const

export function homeContentRef() {
  return getAdminDb().collection(HOME_CONTENT_DOC.collection).doc(HOME_CONTENT_DOC.id)
}

/**
 * Reads the admin-edited home texts. On any failure (e.g. no Admin credentials
 * at build time) it returns null so the home page renders the default texts
 * instead of failing.
 */
export async function getStoredHomeContent(): Promise<unknown> {
  try {
    return (await homeContentRef().get()).data() ?? null
  } catch (error) {
    console.error('Could not load home content, using defaults', error)
    return null
  }
}
