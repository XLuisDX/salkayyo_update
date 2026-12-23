export const REVIEW_COMMENT_MAX = 1000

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

/**
 * Whether a stored review shows the "verified purchase" mark. Reviews saved
 * before non-buyers could review have no flag; they all came from buyers.
 */
export function isVerifiedPurchase(data: { verifiedPurchase?: unknown }): boolean {
  return data.verifiedPurchase !== false
}

/** Average rating rounded to one decimal; 0 when there are no reviews. */
export function ratingAverage(sum: number, count: number): number {
  if (!count) return 0
  return Math.round((sum / count) * 10) / 10
}
