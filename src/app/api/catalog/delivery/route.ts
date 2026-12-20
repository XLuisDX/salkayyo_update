import { getAdminDb } from '@/firebase/admin'
import { defaultPricing } from '@/lib/pricing'
import { DELIVERY_SETTINGS_DOC, parseDeliverySettings } from '@/lib/delivery'
import { catalogError } from '../_respond'

/**
 * Public delivery prices per municipality and the currency/tax settings:
 * `{ delivery, pricing }`. Read fresh on every request (one small document,
 * only loaded by the checkout), so a price change in the admin shows at once.
 */
export async function GET() {
  try {
    const data = (await getAdminDb().collection(DELIVERY_SETTINGS_DOC.collection).doc(DELIVERY_SETTINGS_DOC.id).get()).data()
    return Response.json({ delivery: parseDeliverySettings(data), pricing: data?.pricing ?? defaultPricing })
  } catch (error) {
    return catalogError(error)
  }
}
