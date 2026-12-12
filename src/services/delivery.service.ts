import { doc, getDoc } from 'firebase/firestore'
import { auth, db } from '@/firebase/config'
import { DELIVERY_SETTINGS_DOC, parseDeliverySettings, type DeliverySettings } from '@/lib/delivery'

export class DeliveryService {
  /** Public delivery prices per municipality (read straight from Firestore). */
  static async getSettings(): Promise<DeliverySettings> {
    const snapshot = await getDoc(doc(db, DELIVERY_SETTINGS_DOC.collection, DELIVERY_SETTINGS_DOC.id))
    return parseDeliverySettings(snapshot.data())
  }

  /** Admin: save every municipality's price and availability. */
  static async save(municipalities: DeliverySettings): Promise<void> {
    const user = auth.currentUser
    if (!user) throw new Error('Sign in to continue')
    const response = await fetch('/api/admin/delivery', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await user.getIdToken()}` },
      body: JSON.stringify({ municipalities }),
    })
    if (!response.ok) {
      const data = await response.json().catch(() => ({}))
      throw new Error(data.error ?? 'Could not save delivery settings')
    }
  }
}
