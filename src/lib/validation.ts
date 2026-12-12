import { z } from 'zod'
import { REVIEW_COMMENT_MAX } from '@/lib/reviews'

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
