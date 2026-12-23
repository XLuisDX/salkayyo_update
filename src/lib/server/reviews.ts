import { FieldValue, type DocumentData } from 'firebase-admin/firestore'
import { getAdminDb } from '@/firebase/admin'
import { abbreviateName, isVerifiedPurchase, reviewId } from '@/lib/reviews'
import type { ReviewInput } from '@/lib/validation'
import type { Review } from '@/types'

/*
 * Reviews live in `reviews/{productId}_{uid}` and are written only here (the
 * Firestore rules deny client writes). Each product keeps `ratingCount` and
 * `ratingSum` over its *visible* reviews, adjusted in the same transaction as
 * every review write, so the catalog never has to read reviews to show stars.
 */

export class ReviewError extends Error {
  constructor(message: string, readonly status = 400, readonly code?: string) {
    super(message)
  }
}

function toDate(value: unknown): Date {
  const date = (value as { toDate?: () => Date } | undefined)?.toDate?.()
  return date instanceof Date ? date : new Date()
}

function toReview(id: string, data: DocumentData): Review {
  return {
    id,
    productId: data.productId,
    userId: data.userId,
    authorName: data.authorName ?? '',
    rating: data.rating,
    comment: data.comment ?? '',
    hidden: data.hidden === true,
    verifiedPurchase: isVerifiedPurchase(data),
    createdAt: toDate(data.createdAt),
    updatedAt: data.updatedAt ? toDate(data.updatedAt) : undefined,
  }
}

/** New `ratingCount`/`ratingSum` after removing `remove` and adding `add` (visible ratings). */
function adjustedRating(product: DocumentData | undefined, remove: number | null, add: number | null) {
  let count = Number(product?.ratingCount) || 0
  let sum = Number(product?.ratingSum) || 0
  if (remove !== null) { count -= 1; sum -= remove }
  if (add !== null) { count += 1; sum += add }
  return { ratingCount: Math.max(0, count), ratingSum: Math.max(0, sum), updatedAt: FieldValue.serverTimestamp() }
}

/** True if the customer has a delivered order that contains the product. */
export async function hasReceivedProduct(uid: string, productId: string): Promise<boolean> {
  const delivered = await getAdminDb().collection('orders')
    .where('userId', '==', uid)
    .where('status', '==', 'delivered')
    .get()
  return delivered.docs.some(order => {
    const items = order.data().items
    return Array.isArray(items) && items.some(item => item?.productId === productId)
  })
}

export async function getOwnReview(uid: string, productId: string): Promise<Review | null> {
  const id = reviewId(productId, uid)
  const snapshot = await getAdminDb().collection('reviews').doc(id).get()
  return snapshot.exists ? toReview(id, snapshot.data()!) : null
}

/**
 * Creates or edits the customer's review. Anyone signed in may review; the
 * review is marked as a verified purchase only if they received the product
 * (re-checked on every edit). Editing never changes whether it is hidden.
 */
export async function upsertReview(uid: string, input: ReviewInput): Promise<Review> {
  const verifiedPurchase = await hasReceivedProduct(uid, input.productId)
  const db = getAdminDb()
  const id = reviewId(input.productId, uid)
  const reviewRef = db.collection('reviews').doc(id)
  const productRef = db.collection('products').doc(input.productId)
  const authorName = abbreviateName((await db.collection('users').doc(uid).get()).data()?.name)

  return db.runTransaction(async transaction => {
    const existing = await transaction.get(reviewRef)
    const product = await transaction.get(productRef)
    if (!product.exists) throw new ReviewError('Product not found', 404)

    const previous = existing.exists ? existing.data()! : null
    const hidden = previous?.hidden === true
    const record = {
      productId: input.productId,
      userId: uid,
      authorName,
      rating: input.rating,
      comment: input.comment,
      hidden,
      verifiedPurchase,
      createdAt: previous?.createdAt ?? FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    }
    transaction.set(reviewRef, record)
    if (!hidden) {
      transaction.update(productRef, adjustedRating(product.data(), previous ? previous.rating : null, input.rating))
    }
    return toReview(id, { ...record, createdAt: previous?.createdAt, updatedAt: undefined })
  })
}

async function removeReview(id: string) {
  const db = getAdminDb()
  const reviewRef = db.collection('reviews').doc(id)
  await db.runTransaction(async transaction => {
    const review = await transaction.get(reviewRef)
    if (!review.exists) return
    const data = review.data()!
    const productRef = db.collection('products').doc(data.productId)
    const product = await transaction.get(productRef)
    transaction.delete(reviewRef)
    if (!data.hidden && product.exists) {
      transaction.update(productRef, adjustedRating(product.data(), data.rating, null))
    }
  })
}

/** The author deletes their own review; a no-op if there is none. */
export function deleteOwnReview(uid: string, productId: string): Promise<void> {
  return removeReview(reviewId(productId, uid))
}

/** Admin: delete any review, even one whose product was removed from the catalog. */
export function deleteReview(id: string): Promise<void> {
  return removeReview(id)
}

/** Admin: hide a review from the store (or show it again). Repeating a state changes nothing. */
export async function setReviewHidden(id: string, hidden: boolean): Promise<void> {
  const db = getAdminDb()
  const reviewRef = db.collection('reviews').doc(id)
  await db.runTransaction(async transaction => {
    const review = await transaction.get(reviewRef)
    if (!review.exists) throw new ReviewError('Review not found', 404)
    const data = review.data()!
    if ((data.hidden === true) === hidden) return
    const productRef = db.collection('products').doc(data.productId)
    const product = await transaction.get(productRef)
    transaction.update(reviewRef, { hidden, updatedAt: FieldValue.serverTimestamp() })
    if (product.exists) {
      transaction.update(productRef, hidden
        ? adjustedRating(product.data(), data.rating, null)
        : adjustedRating(product.data(), null, data.rating))
    }
  })
}
