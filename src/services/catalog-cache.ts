import { auth } from '@/firebase/config'

/**
 * The store reads the catalog through the server, which caches it. After the
 * admin changes a product or category directly in Firestore, this tells the
 * server to drop that cache so the store shows the change right away (the
 * cache also expires on its own after a few minutes, so a failure here only
 * delays the change). Never throws: the admin's save already succeeded.
 */
export async function refreshStoreCatalog(): Promise<void> {
  try {
    const token = await auth.currentUser?.getIdToken()
    if (!token) return
    const response = await fetch('/api/admin/catalog/revalidate', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    })
    if (!response.ok) console.error('Could not refresh the store catalog', response.status)
  } catch (error) {
    console.error('Could not refresh the store catalog', error)
  }
}
