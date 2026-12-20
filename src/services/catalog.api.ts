import {
  categoryFromJson,
  listingSearchParams,
  productFromJson,
  reviewFromJson,
  type CatalogPage,
  type CatalogReviewsPage,
  type CategoryJson,
  type ProductJson,
  type ReviewJson,
} from '@/lib/catalog-data'
import type { Category, Product, ProductFilters } from '@/types'

/**
 * The public store's catalog, read through our own /api/catalog routes rather
 * than Firestore directly: the browser never needs to reach Google (blocked
 * from some countries, e.g. Cuba) and responses come from the server cache.
 * The admin panel keeps using ProductsService/CategoriesService.
 */

async function getJson<T>(path: string): Promise<T> {
  const response = await fetch(path)
  if (!response.ok) throw new Error(`Catalog request failed (${response.status}): ${path}`)
  return response.json() as Promise<T>
}

const products = (items: ProductJson[]) => items.map(productFromJson)

export const CatalogApi = {
  async getCategories(): Promise<Category[]> {
    const { categories } = await getJson<{ categories: CategoryJson[] }>('/api/catalog/categories')
    return categories.map(categoryFromJson)
  },

  /** One numbered page (1-based) of the product listing. */
  async getProductsPage(filters: ProductFilters | undefined, page: number): Promise<CatalogPage> {
    const result = await getJson<{ items: ProductJson[]; total: number; page: number }>(
      `/api/catalog/products?${listingSearchParams(filters, page)}`
    )
    return { ...result, items: products(result.items) }
  },

  /** Newest products of a category. */
  async getCategoryProducts(categoryId: string, count: number): Promise<Product[]> {
    return (await this.getProductsPage({ categoryId, sortBy: 'newest', limit: count }, 1)).items
  },

  async getFeatured(count = 8): Promise<Product[]> {
    const { items } = await getJson<{ items: ProductJson[] }>(`/api/catalog/products?featured=1&limit=${count}`)
    return products(items)
  },

  /** Every product matching a text search (names and descriptions). */
  async search(term: string): Promise<Product[]> {
    const { items } = await getJson<{ items: ProductJson[] }>(
      `/api/catalog/products?q=${encodeURIComponent(term)}`
    )
    return products(items)
  },

  /** A product, or null if it no longer exists. */
  async getProduct(id: string): Promise<Product | null> {
    const response = await fetch(`/api/catalog/products/${encodeURIComponent(id)}`)
    if (response.status === 404) return null
    if (!response.ok) throw new Error(`Catalog request failed (${response.status}): product ${id}`)
    const { product } = (await response.json()) as { product: ProductJson }
    return productFromJson(product)
  },

  /** Visible reviews of a product, newest first; pass `nextCursor` back as `after`. */
  async getReviews(productId: string, after?: string | null): Promise<CatalogReviewsPage> {
    const query = after ? `?after=${encodeURIComponent(after)}` : ''
    const page = await getJson<{ items: ReviewJson[]; nextCursor: string | null; hasMore: boolean }>(
      `/api/catalog/products/${encodeURIComponent(productId)}/reviews${query}`
    )
    return { ...page, items: page.items.map(reviewFromJson) }
  },

  /** Visible reviews per star, `{ 5: n, 4: n, … 1: n }`. */
  async getReviewDistribution(productId: string): Promise<Record<number, number>> {
    const { distribution } = await getJson<{ distribution: Record<number, number> }>(
      `/api/catalog/products/${encodeURIComponent(productId)}/reviews?summary=1`
    )
    return distribution
  },
}
