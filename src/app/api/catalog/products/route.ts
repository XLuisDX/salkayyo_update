import { parsePage } from '@/lib/pagination'
import { parseListingSearchParams } from '@/lib/catalog-data'
import { getFeaturedProducts, getProductsPage, searchProducts } from '@/lib/server/catalog'
import { badRequest, catalogError } from '../_respond'

const MAX_SEARCH_LENGTH = 100

/**
 * Public product listing, read on the server (see lib/server/catalog.ts):
 * - `?q=term`                  → `{ items }` every match of a text search
 * - `?featured=1`              → `{ items }` featured products, newest first
 * - otherwise (filters, page)  → `{ items, total, page }` one listing page
 */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams
  try {
    const term = params.get('q')?.trim()
    if (term !== undefined && term !== '') {
      if (term.length > MAX_SEARCH_LENGTH) return badRequest()
      return Response.json({ items: await searchProducts(term) })
    }

    if (params.get('featured') === '1') {
      return Response.json({ items: await getFeaturedProducts(parseListingSearchParams(params).limit) })
    }

    return Response.json(await getProductsPage(parseListingSearchParams(params), parsePage(params.get('page'))))
  } catch (error) {
    return catalogError(error)
  }
}
