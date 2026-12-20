import type { Pricing } from '@/lib/pricing'
import { auth } from '@/firebase/config'
import type { DeliverySettings } from '@/lib/delivery'

export class DeliveryService {
  /** Public delivery prices per municipality, read through the server (works where Google is blocked). */
  static async getSettings(): Promise<{ delivery: DeliverySettings; pricing: Pricing }> {
    const response = await fetch('/api/catalog/delivery', { cache: 'no-store' })
    if (!response.ok) throw new Error(`Could not load delivery prices (${response.status})`)
    return response.json()
  }

  /** Admin: save every municipality's price and availability. */
  static async save(municipalities: DeliverySettings, pricing: Pricing): Promise<void> {
    const user = auth.currentUser
    if (!user) throw new Error('Sign in to continue')
    const response = await fetch('/api/admin/delivery', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await user.getIdToken()}` },
      body: JSON.stringify({ municipalities, pricing }),
    })
    if (!response.ok) {
      const data = await response.json().catch(() => ({}))
      throw new Error(data.error ?? 'Could not save delivery settings')
    }
  }
}
