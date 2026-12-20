import { Suspense } from 'react'
import { setRequestLocale } from 'next-intl/server'
import { parsePage } from '@/lib/pagination'
import { CATALOG_PAGE_SIZE } from '@/lib/catalog-data'
import { getCategories, getProductsPage, orNull } from '@/lib/server/catalog'
import { ProductsCatalog, ProductsLoading } from './ProductsCatalog'

interface ProductsPageProps {
  params: Promise<{ locale: string }>
  searchParams: Promise<{ page?: string | string[] }>
}

/**
 * The first view (default filters, ?page=N) arrives rendered from the server
 * cache; filtering, searching and paging then go through /api/catalog.
 */
export default async function ProductsPage({ params, searchParams }: ProductsPageProps) {
  const { locale } = await params
  setRequestLocale(locale)
  const pageParam = (await searchParams).page
  const page = parsePage(Array.isArray(pageParam) ? pageParam[0] : pageParam)

  const [initialPage, categories] = await Promise.all([
    orNull(getProductsPage({ sortBy: 'newest', limit: CATALOG_PAGE_SIZE }, page)),
    orNull(getCategories()),
  ])

  return (
    // useSearchParams() in the catalog needs a boundary above it.
    <Suspense fallback={<ProductsLoading />}>
      <ProductsCatalog initialPage={initialPage} initialCategories={categories} />
    </Suspense>
  )
}
