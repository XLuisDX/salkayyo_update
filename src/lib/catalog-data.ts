import type { Category, Product, ProductFilters, Review } from '@/types'
import { isVerifiedPurchase, ratingAverage } from '@/lib/reviews'
import { parseVariants } from '@/lib/variants'

/**
 * Shared mapping between Firestore documents and the catalog types.
 * Pure on purpose: used by the browser services, the server catalog
 * (firebase-admin) and the JSON responses of /api/catalog.
 */

// Raw Firestore document data (legacy documents use older field names).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Doc = Record<string, any>

// Firestore stores images as an ordered array of objects, not plain URL strings.
interface FirestoreProductImage {
  url: string
  order?: number
  isPrimary?: boolean
}

function extractImageUrls(images: unknown): string[] {
  if (!Array.isArray(images)) return []

  // Legacy/simple shape: already an array of URL strings.
  if (images.length > 0 && typeof images[0] === 'string') {
    return images as string[]
  }

  return (images as FirestoreProductImage[])
    .filter((img) => !!img?.url)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    .map((img) => img.url)
}

/** Works with both the web SDK and the firebase-admin document data. */
export function mapProductData(id: string, raw: unknown): Product {
  const data = raw as Doc
  return {
    id,
    ...(data.translations && { translations: data.translations }),
    title: data.name ?? data.title ?? '',
    description: data.description ?? '',
    price: Number(data.pricePerUnit ?? data.price ?? 0),
    images: extractImageUrls(data.images),
    categoryId: data.categoryId,
    stock: Number(data.stockQuantity ?? data.stock ?? 0),
    reference: data.code ?? data.reference,
    tags: data.tags || [],
    isActive: data.active ?? data.isActive ?? true,
    featured: data.featured || false,
    showInHero: data.showInHero === true,
    variants: parseVariants(data.variants) ?? null,
    ratingCount: Number(data.ratingCount) || 0,
    ratingAverage: ratingAverage(Number(data.ratingSum) || 0, Number(data.ratingCount) || 0),
    createdAt: data.createdAt?.toDate?.() || new Date(),
    updatedAt: data.updatedAt?.toDate?.(),
  }
}

export function mapCategoryData(id: string, raw: unknown): Category {
  const data = raw as Doc
  return {
    id,
    translations: data.translations,
    name: data.name,
    slug: data.slug,
    description: data.description,
    image: data.image,
    createdAt: data.createdAt?.toDate?.() || new Date(),
  }
}

export function mapReviewData(id: string, raw: unknown): Review {
  const data = raw as Doc
  return {
    id,
    productId: data.productId,
    userId: data.userId,
    authorName: data.authorName ?? '',
    rating: Number(data.rating) || 0,
    comment: data.comment ?? '',
    hidden: data.hidden === true,
    verifiedPurchase: isVerifiedPurchase(data),
    createdAt: data.createdAt?.toDate?.() || new Date(),
    updatedAt: data.updatedAt?.toDate?.(),
  }
}

// ---------------------------------------------------------------------------
// JSON shape: dates travel as ISO strings (Next's data cache and API responses
// are JSON), and are turned back into Date objects on arrival.

type WithJsonDates<T> = Omit<T, 'createdAt' | 'updatedAt'> & { createdAt: string; updatedAt?: string }

export type ProductJson = WithJsonDates<Product>
export type CategoryJson = WithJsonDates<Category>
export type ReviewJson = WithJsonDates<Review>

const toIso = (date: Date | undefined) => (date ? date.toISOString() : undefined)
const fromIso = (value: string | Date | undefined) => (value ? new Date(value) : undefined)

export function productToJson(product: Product): ProductJson {
  return { ...product, createdAt: product.createdAt.toISOString(), updatedAt: toIso(product.updatedAt) }
}

export function categoryToJson(category: Category): CategoryJson {
  return { ...category, createdAt: category.createdAt.toISOString() }
}

export function reviewToJson(review: Review): ReviewJson {
  return { ...review, createdAt: review.createdAt.toISOString(), updatedAt: toIso(review.updatedAt) }
}

export function productFromJson(product: ProductJson): Product {
  return { ...product, createdAt: fromIso(product.createdAt) ?? new Date(), updatedAt: fromIso(product.updatedAt) }
}

export function categoryFromJson(category: CategoryJson): Category {
  return { ...category, createdAt: fromIso(category.createdAt) ?? new Date() }
}

export function reviewFromJson(review: ReviewJson): Review {
  // Cached JSON from before the flag existed has no `verifiedPurchase`.
  return { ...review, verifiedPurchase: isVerifiedPurchase(review), createdAt: fromIso(review.createdAt) ?? new Date(), updatedAt: fromIso(review.updatedAt) }
}

/** One numbered page of the product listing. */
export interface CatalogPage {
  items: Product[]
  total: number
  /** The page actually returned: the requested one, clamped to the last page. */
  page: number
}

/** A page of a product's visible reviews; pass `nextCursor` back to read the next one. */
export interface CatalogReviewsPage {
  items: Review[]
  nextCursor: string | null
  hasMore: boolean
}

// ---------------------------------------------------------------------------
// Product listing query: the same filters travel as URL parameters between the
// store page and GET /api/catalog/products, so both ends share one encoding.

export const CATALOG_PAGE_SIZE = 12
export const CATALOG_MAX_LIMIT = 60
// The category page has no "Load more" control yet — bounded to a generous
// cap instead of an unlimited fetch. See progress.md for the follow-up.
export const CATEGORY_PRODUCTS_LIMIT = 60
export const RELATED_PRODUCTS_SHOWN = 4

/** "Related products": the newest of the same category, without the product itself. */
export function pickRelated(product: Pick<Product, 'id'>, candidates: Product[]): Product[] {
  return candidates.filter((p) => p.id !== product.id).slice(0, RELATED_PRODUCTS_SHOWN)
}

/** The filters that actually change a listing query (no search, no paging). */
export interface ListingFilters {
  categoryId?: string
  minPrice?: number
  maxPrice?: number
  sortBy: NonNullable<ProductFilters['sortBy']>
  limit: number
}

const SORTS = ['price-asc', 'price-desc', 'newest', 'oldest'] as const

function price(value: unknown): number | undefined {
  if (value === null || value === undefined || (typeof value === 'string' && value.trim() === '')) return undefined
  const n = Number(value)
  return Number.isFinite(n) && n >= 0 ? n : undefined
}

function categoryParam(value: string | null | undefined): string | undefined {
  if (!value || value.length > 128 || value.includes('/')) return undefined
  return value
}

/** Clean, normalised listing filters; anything invalid is dropped. */
export function normalizeListingFilters(filters: ProductFilters | undefined): ListingFilters {
  const sortBy = SORTS.find((sort) => sort === filters?.sortBy) ?? 'newest'
  const limit = Number.isInteger(filters?.limit) && filters!.limit! > 0
    ? Math.min(filters!.limit!, CATALOG_MAX_LIMIT)
    : CATALOG_PAGE_SIZE
  const minPrice = price(filters?.minPrice)
  const maxPrice = price(filters?.maxPrice)
  return {
    ...(categoryParam(filters?.categoryId) && { categoryId: filters!.categoryId }),
    ...(minPrice !== undefined && { minPrice }),
    ...(maxPrice !== undefined && { maxPrice }),
    sortBy,
    limit,
  }
}

/** URL parameters for GET /api/catalog/products. */
export function listingSearchParams(filters: ProductFilters | undefined, page = 1): URLSearchParams {
  const clean = normalizeListingFilters(filters)
  const params = new URLSearchParams()
  if (clean.categoryId) params.set('category', clean.categoryId)
  if (clean.minPrice !== undefined) params.set('minPrice', String(clean.minPrice))
  if (clean.maxPrice !== undefined) params.set('maxPrice', String(clean.maxPrice))
  params.set('sort', clean.sortBy)
  params.set('limit', String(clean.limit))
  if (page > 1) params.set('page', String(page))
  return params
}

/** Reads the filters back from GET /api/catalog/products parameters. */
export function parseListingSearchParams(params: URLSearchParams): ListingFilters {
  const limit = params.get('limit')
  return normalizeListingFilters({
    categoryId: params.get('category') ?? undefined,
    minPrice: price(params.get('minPrice')),
    maxPrice: price(params.get('maxPrice')),
    sortBy: (params.get('sort') ?? undefined) as ProductFilters['sortBy'],
    limit: limit && /^\d+$/.test(limit) ? Number(limit) : undefined,
  })
}

/**
 * Firestore requires the first orderBy() to match the field used in an
 * inequality (>=, <=) filter. A price range filter therefore forces sorting by
 * price — sorting by date while range-filtering by a different field isn't
 * supported.
 */
export function resolveListingSort(filters: Pick<ListingFilters, 'minPrice' | 'maxPrice' | 'sortBy'>): {
  field: 'pricePerUnit' | 'createdAt'
  direction: 'asc' | 'desc'
} {
  const hasPriceFilter = filters.minPrice !== undefined || filters.maxPrice !== undefined

  if (hasPriceFilter) {
    return { field: 'pricePerUnit', direction: filters.sortBy === 'price-desc' ? 'desc' : 'asc' }
  }

  switch (filters.sortBy) {
    case 'price-asc':
      return { field: 'pricePerUnit', direction: 'asc' }
    case 'price-desc':
      return { field: 'pricePerUnit', direction: 'desc' }
    case 'oldest':
      return { field: 'createdAt', direction: 'asc' }
    case 'newest':
    default:
      return { field: 'createdAt', direction: 'desc' }
  }
}
