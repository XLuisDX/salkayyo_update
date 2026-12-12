import { z } from 'zod'
import { documentId } from '@/lib/utils'

export const REVIEW_COMMENT_MAX = 1000

/** What a customer sends when writing or editing their review of a product. */
export const reviewInput = z.object({
  productId: documentId,
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().max(REVIEW_COMMENT_MAX).default(''),
})

export type ReviewInput = z.infer<typeof reviewInput>

/** One review per customer and product: the document id encodes both. */
export function reviewId(productId: string, uid: string): string {
  return `${productId}_${uid}`
}

const capitalize = (word: string) => word.charAt(0).toLocaleUpperCase() + word.slice(1)

/** "ana maría lópez" → "Ana L.": first name plus last initial, shown publicly on reviews. */
export function abbreviateName(name: unknown): string {
  if (typeof name !== 'string') return ''
  const words = name.trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) return ''
  const first = capitalize(words[0])
  if (words.length === 1) return first
  return `${first} ${words[words.length - 1].charAt(0).toLocaleUpperCase()}.`
}

/** Average rating rounded to one decimal; 0 when there are no reviews. */
export function ratingAverage(sum: number, count: number): number {
  if (!count) return 0
  return Math.round((sum / count) * 10) / 10
}
