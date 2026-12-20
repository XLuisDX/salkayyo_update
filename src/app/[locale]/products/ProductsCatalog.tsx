'use client'

import { useEffect, useState, useCallback, useRef } from 'react'
import { useSearchParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { usePathname, useRouter } from '@/i18n/routing'
import { Product, Category, ProductFilters as Filters } from '@/types'
import { CatalogApi } from '@/services/catalog.api'
import { CATALOG_PAGE_SIZE, type CatalogPage } from '@/lib/catalog-data'
import { ProductGrid } from '@/components/products/ProductGrid'
import { ProductFilters } from '@/components/products/ProductFilters'
import { PageHeader } from '@/components/common/PageHeader'
import { LogoWatermarks } from '@/components/common/LogoWatermarks'
import { Pagination } from '@/components/common/Pagination'
import { parsePage, totalPages } from '@/lib/pagination'

const PAGE_SIZE = CATALOG_PAGE_SIZE

export function ProductsShell({ children }: { children: React.ReactNode }) {
  const t = useTranslations('products')
  return (
    <div className="relative overflow-hidden">
      <LogoWatermarks />
      <div className="container relative z-10 py-8">
        <PageHeader title={t('all')} description={t('allSubtitle')} />
        {children}
      </div>
    </div>
  )
}

export function ProductsLoading() {
  return <ProductsShell><ProductGrid products={[]} loading skeletonCount={PAGE_SIZE} /></ProductsShell>
}

interface ProductsCatalogProps {
  /** The requested page with the default filters, read on the server; null if that failed. */
  initialPage: CatalogPage | null
  /** Read on the server; null if that failed, and the browser loads them instead. */
  initialCategories: Category[] | null
}

export function ProductsCatalog({ initialPage, initialCategories }: ProductsCatalogProps) {
  const tCommon = useTranslations('common')
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const page = parsePage(searchParams.get('page'))

  const [products, setProducts] = useState<Product[]>(initialPage?.items ?? [])
  const [total, setTotal] = useState(initialPage?.total ?? 0)
  const [categories, setCategories] = useState<Category[]>(initialCategories ?? [])
  const [loading, setLoading] = useState(initialPage === null)
  const [filters, setFilters] = useState<Filters>({
    sortBy: 'newest',
    limit: PAGE_SIZE,
  })

  const requestVersion = useRef(0)
  const pendingPageReset = useRef(false)
  // The server already rendered this page with the default filters: skip
  // reading it again on the first run (consumed once).
  const serverPage = useRef(initialPage)
  const initialFilters = useRef(filters)
  // Search has no server-side paging: results are read once per term and sliced.
  const searchCache = useRef<{ term: string; results: Product[] } | null>(null)

  useEffect(() => {
    if (initialCategories !== null) return
    CatalogApi.getCategories()
      .then(setCategories)
      .catch((error) => console.error('Error loading categories:', error))
  }, [initialCategories])

  const goToPage = useCallback((next: number, mode: 'push' | 'replace' = 'push') => {
    const params = new URLSearchParams(searchParams.toString())
    if (next <= 1) params.delete('page')
    else params.set('page', String(next))
    const query = params.toString()
    router[mode](query ? `${pathname}?${query}` : pathname, { scroll: false })
  }, [pathname, router, searchParams])

  const loadPage = useCallback(async (currentFilters: Filters, currentPage: number, version: number) => {
    setLoading(true)

    try {
      let items: Product[]
      let count: number

      const term = currentFilters.search?.trim()
      if (term) {
        if (searchCache.current?.term !== term) {
          const results = await CatalogApi.search(term)
          if (version !== requestVersion.current) return
          searchCache.current = { term, results }
        }
        const results = searchCache.current.results
        items = results.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)
        count = results.length
      } else {
        const response = await CatalogApi.getProductsPage(currentFilters, currentPage)
        if (version !== requestVersion.current) return
        items = response.items
        count = response.total
      }

      const lastPage = totalPages(count, PAGE_SIZE)
      if (currentPage > lastPage) {
        goToPage(lastPage, 'replace')
        return
      }

      setProducts(items)
      setTotal(count)
      setLoading(false)
    } catch (error) {
      console.error('Error loading products:', error)
      if (version === requestVersion.current) setLoading(false)
    }
  }, [goToPage])

  useEffect(() => {
    // A filter change also resets the URL to page 1, which lands a render
    // later — skip loading the old page number for the new filters meanwhile.
    if (pendingPageReset.current) {
      if (page !== 1) return
      pendingPageReset.current = false
    }
    const rendered = serverPage.current
    if (rendered && filters === initialFilters.current) {
      if (page === rendered.page) {
        serverPage.current = null
        return
      }
      // ?page=N past the end: the server returned the last page instead —
      // fix the URL and keep showing it (still skipped on the next run).
      if (page > rendered.page && totalPages(rendered.total, PAGE_SIZE) === rendered.page) {
        goToPage(rendered.page, 'replace')
        return
      }
    }
    serverPage.current = null
    const version = ++requestVersion.current
    const timer = setTimeout(() => loadPage(filters, page, version), filters.search ? 300 : 0)
    return () => {
      clearTimeout(timer)
      if (requestVersion.current === version) requestVersion.current = version + 1
    }
  }, [filters, page, loadPage, goToPage])

  const handleFilterChange = (newFilters: Filters) => {
    requestVersion.current++
    setLoading(true)
    setFilters({ ...newFilters, limit: PAGE_SIZE, page: undefined })
    if (page !== 1) {
      pendingPageReset.current = true
      goToPage(1, 'replace')
    }
  }

  const handlePageChange = (next: number) => {
    goToPage(next)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const from = (page - 1) * PAGE_SIZE + 1
  const to = from + products.length - 1

  return (
    <ProductsShell>
      <div className="mb-8">
        <ProductFilters
          filters={filters}
          categories={categories}
          onFilterChange={handleFilterChange}
        />
      </div>

      <ProductGrid products={products} loading={loading} skeletonCount={PAGE_SIZE} />

      {!loading && total > 0 && (
        <div className="mt-10 flex flex-col items-center gap-3">
          <Pagination
            page={page}
            totalPages={totalPages(total, PAGE_SIZE)}
            onPageChange={handlePageChange}
          />
          <p className="text-sm text-muted-foreground tabular-nums">
            {tCommon('showingRange', { from, to, total })}
          </p>
        </div>
      )}
    </ProductsShell>
  )
}
