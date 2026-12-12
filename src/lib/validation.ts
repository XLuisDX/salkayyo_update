import { z } from 'zod'
import { REVIEW_COMMENT_MAX } from '@/lib/reviews'
import { MAX_DELIVERY_PRICE_CENTS, MUNICIPALITY_IDS, type MunicipalityId } from '@/lib/delivery'

/*
 * zod schemas for request bodies. Kept out of `lib/utils.ts` and `lib/reviews.ts`,
 * which nearly every page imports, so zod stays out of the shared client bundle.
 */

/** A Firestore document id received from a client: one path segment, never "." or "..". */
export const documentId = z.string().min(1).max(128).regex(/^[^/]+$/).refine(id => !['.', '..'].includes(id))

/** What a customer sends when writing or editing their review of a product. */
export const reviewInput = z.object({
  productId: documentId,
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().max(REVIEW_COMMENT_MAX).default(''),
})

export type ReviewInput = z.infer<typeof reviewInput>

const municipalityDelivery = z.object({
  enabled: z.boolean(),
  priceCents: z.number().int().min(0).max(MAX_DELIVERY_PRICE_CENTS).nullable(),
}).refine(entry => !entry.enabled || entry.priceCents !== null, 'A delivered municipality needs a price')

/** Admin → Delivery: every municipality, exactly once. */
export const deliverySettingsInput = z.object(
  Object.fromEntries(MUNICIPALITY_IDS.map(id => [id, municipalityDelivery])) as Record<MunicipalityId, typeof municipalityDelivery>,
).strict()
