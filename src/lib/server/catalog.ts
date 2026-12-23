import { unstable_cache } from 'next/cache'
import type { Query } from 'firebase-admin/firestore'
import { getAdminDb } from '@/firebase/admin'
import { matchesCatalog } from '@/lib/catalog'
import { pickHeroProducts } from '@/lib/hero-products'
import { totalPages } from '@/lib/pagination'
import {
  categoryFromJson,
  categoryToJson,
  mapCategoryData,
  mapProductData,
  mapReviewData,
  normalizeListingFilters,
  productFromJson,
  productToJson,
  resolveListingSort,
  reviewFromJson,
  reviewToJson,
  type CatalogPage,
  type CatalogReviewsPage,
  type ListingFilters,
  type ProductJson,
} from '@/lib/catalog-data'
import type { Category, Product, ProductFilters } from '@/types'

/**
 * Public catalog read on the server with firebase-admin, so the browser only
 * ever talks to our own domain (Google blocks Firestore from some countries,
 * e.g. Cuba) and repeated visits are served from Next's data cache instead of
 * Firestore.
 *
 * Every entry is tagged: the admin panel and the order/review routes call
 * revalidateTag() after a change, so the cache is dropped right away; the
 * time-based expiry below is only a safety net for changes made elsewhere
 * (e.g. the Cloud Function that returns stock when an order is cancelled).
 *
 * Cached values are JSON (dates as ISO strings) and are revived on the way out.
 */

export const CATALOG_TAG = 'catalog'
export const REVIEWS_TAG = 'reviews'
export const CATALOG_REVALIDATE_SECONDS = 300

const SEARCH_POOL_LIMIT = 200
const REVIEWS_PAGE_SIZE = 10

const catalogCache = { tags: [CATALOG_TAG], revalidate: CATALOG_REVALIDATE_SECONDS }
const reviewsCache = { tags: [REVIEWS_TAG], revalidate: CATALOG_REVALIDATE_SECONDS }

const products = () => getAdminDb().collection('products')

/**
 * For server-rendered pages: the data, or null if it couldn't be read (e.g. no
 * Admin credentials at build time). The page then lets the browser load it
 * through /api/catalog instead of failing the render.
 */
export async function orNull<T>(load: Promise<T>): Promise<T | null> {
  try {
    return await load
  } catch (error) {
    console.error('Could not read the catalog on the server; the browser will retry', error)
    return null
  }
}

// ---------------------------------------------------------------------------
// Categories

const cachedCategories = unstable_cache(
  async () => {
    const snapshot = await getAdminDb().collection('categories').orderBy('name', 'asc').get()
    return snapshot.docs.map((doc) => categoryToJson(mapCategoryData(doc.id, doc.data())))
  },
  ['catalog-categories'],
  catalogCache
)

export async function getCategories(): Promise<Category[]> {
  return (await cachedCategories()).map(categoryFromJson)
}

export async function getCategoryBySlug(slug: string): Promise<Category | null> {
  return (await getCategories()).find((category) => category.slug === slug) ?? null
}

// ---------------------------------------------------------------------------
// Products

const cachedProduct = unstable_cache(
  async (id: string): Promise<ProductJson | null> => {
    const snapshot = await products().doc(id).get()
    return snapshot.exists ? productToJson(mapProductData(snapshot.id, snapshot.data())) : null
  },
  ['catalog-product'],
  catalogCache
)

/** A single product, or null if it doesn't exist (inactive ones included, as before). */
export async function getProduct(id: string): Promise<Product | null> {
  const product = await cachedProduct(id)
  return product ? productFromJson(product) : null
}

const cachedFeatured = unstable_cache(
  async (count: number) => {
    const snapshot = await products()
      .where('featured', '==', true)
      .orderBy('createdAt', 'desc')
      .limit(count)
      .get()
    return snapshot.docs.map((doc) => productToJson(mapProductData(doc.id, doc.data())))
  },
  ['catalog-featured'],
  catalogCache
)

export async function getFeaturedProducts(count = 8): Promise<Product[]> {
  return (await cachedFeatured(count)).map(productFromJson)
}

/** How many of the newest products the hero chooses from. */
const HERO_POOL_LIMIT = 60

const cachedHero = unstable_cache(
  async (count: number) => {
    // Equality only, so no composite index is needed; few products are marked,
    // and they are sorted here, newest first.
    const [marked, newest] = await Promise.all([
      products().where('showInHero', '==', true).get(),
      products().orderBy('createdAt', 'desc').limit(HERO_POOL_LIMIT).get(),
    ])
    const toProducts = (snapshot: typeof marked) => snapshot.docs.map((doc) => mapProductData(doc.id, doc.data()))
    const chosen = toProducts(marked).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    return pickHeroProducts(chosen, toProducts(newest), count).map(productToJson)
  },
  ['catalog-hero'],
  catalogCache
)

/** The home page hero's products: see pickHeroProducts(). */
export async function getHeroProducts(count = 4): Promise<Product[]> {
  return (await cachedHero(count)).map(productFromJson)
}

function filteredQuery(filters: ListingFilters): Query {
  let query: Query = products()
  if (filters.categoryId) query = query.where('categoryId', '==', filters.categoryId)
  if (filters.minPrice !== undefined) query = query.where('pricePerUnit', '>=', filters.minPrice)
  if (filters.maxPrice !== undefined) query = query.where('pricePerUnit', '<=', filters.maxPrice)
  return query
}

const cachedPage = unstable_cache(
  async (filters: ListingFilters, page: number) => {
    const query = filteredQuery(filters)
    const total = (await query.count().get()).data().count
    // An out-of-range ?page=N lands on the real last page.
    const current = Math.min(Math.max(page, 1), totalPages(total, filters.limit))
    const { field, direction } = resolveListingSort(filters)
    const snapshot = await query
      .orderBy(field, direction)
      .offset((current - 1) * filters.limit)
      .limit(filters.limit)
      .get()
    return {
      items: snapshot.docs.map((doc) => productToJson(mapProductData(doc.id, doc.data()))),
      total,
      page: current,
    }
  },
  ['catalog-page'],
  catalogCache
)

/** One numbered page (1-based) of the listing for the given filters. */
export async function getProductsPage(filters: ProductFilters | undefined, page = 1): Promise<CatalogPage> {
  const result = await cachedPage(normalizeListingFilters(filters), page)
  return { ...result, items: result.items.map(productFromJson) }
}

/** Newest products of a category (category page and "related products"). */
export async function getCategoryProducts(categoryId: string, count: number): Promise<Product[]> {
  return (await getProductsPage({ categoryId, sortBy: 'newest', limit: count })).items
}

const cachedSearchPool = unstable_cache(
  async () => {
    const snapshot = await products().limit(SEARCH_POOL_LIMIT).get()
    return snapshot.docs.map((doc) => productToJson(mapProductData(doc.id, doc.data())))
  },
  ['catalog-search-pool'],
  catalogCache
)

/**
 * Substring search across names and descriptions (both languages). Firestore
 * has no full-text search, so a bounded batch is read once into the cache and
 * every search filters that in memory — the browser only receives the matches.
 */
export async function searchProducts(term: string): Promise<Product[]> {
  const pool = await cachedSearchPool()
  return pool.filter((product) => matchesCatalog(product, term)).map(productFromJson)
}

// ---------------------------------------------------------------------------
// Reviews (only visible ones)

const cachedReviews = unstable_cache(
  async (productId: string, after: string | null) => {
    let query: Query = getAdminDb()
      .collection('reviews')
      .where('productId', '==', productId)
      .where('hidden', '==', false)
      .orderBy('createdAt', 'desc')
    if (after) {
      const cursor = await getAdminDb().collection('reviews').doc(after).get()
      if (!cursor.exists) return { items: [], nextCursor: null, hasMore: false }
      query = query.startAfter(cursor)
    }
    const snapshot = await query.limit(REVIEWS_PAGE_SIZE + 1).get()
    const docs = snapshot.docs.slice(0, REVIEWS_PAGE_SIZE)
    return {
      items: docs.map((doc) => reviewToJson(mapReviewData(doc.id, doc.data()))),
      nextCursor: docs.at(-1)?.id ?? null,
      hasMore: snapshot.docs.length > REVIEWS_PAGE_SIZE,
    }
  },
  ['catalog-reviews'],
  reviewsCache
)

/** Visible reviews of a product, newest first, 10 per page. */
export async function getProductReviews(productId: string, after: string | null = null): Promise<CatalogReviewsPage> {
  const page = await cachedReviews(productId, after)
  return { ...page, items: page.items.map(reviewFromJson) }
}

/** Visible reviews per star, `{ 5: n, 4: n, … 1: n }` — exact, not limited to a page. */
export const getReviewDistribution = unstable_cache(
  async (productId: string): Promise<Record<number, number>> => {
    const counts = await Promise.all([5, 4, 3, 2, 1].map(async (rating) => {
      const snapshot = await getAdminDb()
        .collection('reviews')
        .where('productId', '==', productId)
        .where('hidden', '==', false)
        .where('rating', '==', rating)
        .count()
        .get()
      return [rating, snapshot.data().count] as const
    }))
    return Object.fromEntries(counts)
  },
  ['catalog-review-distribution'],
  reviewsCache
)
