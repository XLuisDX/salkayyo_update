import {
  collection,
  getDocs,
  getCountFromServer,
  query,
  where,
  orderBy,
  limit,
  startAfter,
  DocumentData,
  QueryConstraint,
  QueryDocumentSnapshot,
} from 'firebase/firestore'
import { auth, db } from '@/firebase/config'
import type { ReviewInput } from '@/lib/validation'
import type { Review } from '@/types'

const PRODUCT_PAGE_SIZE = 10
const ADMIN_PAGE_SIZE = 50

type Cursor = QueryDocumentSnapshot<DocumentData> | null

export interface ReviewsPage {
  items: Review[]
  nextCursor: Cursor
  hasMore: boolean
}

export interface ReviewEligibility {
  canReview: boolean
  review: Review | null
}

/** Error from the reviews API, carrying its `code` (e.g. NOT_PURCHASED). */
export class ReviewRequestError extends Error {
  constructor(message: string, readonly code?: string) {
    super(message)
  }
}

function toDate(value: unknown): Date {
  if (value && typeof (value as { toDate?: unknown }).toDate === 'function') {
    return (value as { toDate: () => Date }).toDate()
  }
  return value ? new Date(value as string) : new Date()
}

function mapReview(id: string, data: DocumentData): Review {
  return {
    id,
    productId: data.productId,
    userId: data.userId,
    authorName: data.authorName ?? '',
    rating: Number(data.rating) || 0,
    comment: data.comment ?? '',
    hidden: data.hidden === true,
    createdAt: toDate(data.createdAt),
    updatedAt: data.updatedAt ? toDate(data.updatedAt) : undefined,
  }
}

async function getPage(constraints: QueryConstraint[], pageSize: number, cursor?: Cursor): Promise<ReviewsPage> {
  const page = [...constraints, orderBy('createdAt', 'desc')]
  if (cursor) page.push(startAfter(cursor))
  page.push(limit(pageSize + 1))
  const snapshot = await getDocs(query(collection(db, 'reviews'), ...page))
  const docs = snapshot.docs.slice(0, pageSize)
  return {
    items: docs.map(doc => mapReview(doc.id, doc.data())),
    nextCursor: docs.at(-1) ?? null,
    hasMore: snapshot.docs.length > pageSize,
  }
}

async function callApi<T>(path: string, init: RequestInit = {}): Promise<T> {
  const user = auth.currentUser
  if (!user) throw new ReviewRequestError('Sign in to continue', 'UNAUTHENTICATED')
  const token = await user.getIdToken()
  const response = await fetch(path, {
    ...init,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, ...init.headers },
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new ReviewRequestError(data.error ?? 'Request failed', data.code)
  return data as T
}

/** Review from a JSON API response (dates arrive as strings). */
const fromJson = (review: Review | null) => (review ? mapReview(review.id, review) : null)

export class ReviewsService {
  /** Visible reviews of a product, newest first, 10 per page. */
  static getForProduct(productId: string, cursor?: Cursor): Promise<ReviewsPage> {
    return getPage([where('productId', '==', productId), where('hidden', '==', false)], PRODUCT_PAGE_SIZE, cursor)
  }

  /** Visible reviews per star, `{ 5: n, 4: n, … 1: n }` — exact, not limited to a page. */
  static async getDistribution(productId: string): Promise<Record<number, number>> {
    const counts = await Promise.all([5, 4, 3, 2, 1].map(async rating => {
      const snapshot = await getCountFromServer(query(collection(db, 'reviews'),
        where('productId', '==', productId), where('hidden', '==', false), where('rating', '==', rating)))
      return [rating, snapshot.data().count] as const
    }))
    return Object.fromEntries(counts)
  }

  /** Admin: every review, newest first, 50 per page. */
  static getAllForAdmin(cursor?: Cursor): Promise<ReviewsPage> {
    return getPage([], ADMIN_PAGE_SIZE, cursor)
  }

  static async getEligibility(productId: string): Promise<ReviewEligibility> {
    const data = await callApi<ReviewEligibility>(`/api/reviews/eligibility?productId=${encodeURIComponent(productId)}`)
    return { canReview: data.canReview, review: fromJson(data.review) }
  }

  static async save(input: ReviewInput): Promise<Review> {
    const data = await callApi<{ review: Review }>('/api/reviews', { method: 'POST', body: JSON.stringify(input) })
    return fromJson(data.review)!
  }

  static async remove(productId: string): Promise<void> {
    await callApi(`/api/reviews?productId=${encodeURIComponent(productId)}`, { method: 'DELETE' })
  }

  static async setHidden(id: string, hidden: boolean): Promise<void> {
    await callApi('/api/admin/reviews', { method: 'PATCH', body: JSON.stringify({ id, hidden }) })
  }

  static async adminDelete(id: string): Promise<void> {
    await callApi(`/api/admin/reviews?id=${encodeURIComponent(id)}`, { method: 'DELETE' })
  }
}
