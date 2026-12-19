'use client'

import { Suspense, useEffect, useState, useCallback, useRef } from 'react'
import { useSearchParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { usePathname, useRouter } from '@/i18n/routing'
import { Product, Category, ProductFilters as Filters } from '@/types'
import { ProductsService, type ProductPageCursors } from '@/services/products.service'
import { CategoriesService } from '@/services/categories.service'
import { ProductGrid } from '@/components/products/ProductGrid'
import { ProductFilters } from '@/components/products/ProductFilters'
import { PageHeader } from '@/components/common/PageHeader'
import { LogoWatermarks } from '@/components/common/LogoWatermarks'
import { Pagination } from '@/components/common/Pagination'
import { parsePage, totalPages } from '@/lib/pagination'

const PAGE_SIZE = 12

export default function ProductsPage() {
  // useSearchParams() opts the subtree out of prerendering; the boundary keeps
  // the static build working and shows the skeleton grid until hydration.
  return (
    <Suspense fallback={<ProductsShell><ProductGrid products={[]} loading /></ProductsShell>}>
      <ProductsCatalog />
    </Suspense>
  )
}

function ProductsShell({ children }: { children: React.ReactNode }) {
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

function ProductsCatalog() {
  const tCommon = useTranslations('common')
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const page = parsePage(searchParams.get('page'))

  const [products, setProducts] = useState<Product[]>([])
  const [total, setTotal] = useState(0)
  const [categories, setCategories] = useState<Category[]>([])
  const [loading, setLoading] = useState(true)
  const [filters, setFilters] = useState<Filters>({
    sortBy: 'newest',
    limit: PAGE_SIZE,
  })

  const requestVersion = useRef(0)
  const pendingPageReset = useRef(false)
  // Firestore cursors are only valid for the filters they were read with.
  const cursorsRef = useRef<{ filters: Filters; map: ProductPageCursors } | null>(null)
  // Search has no server-side paging: results are read once per term and sliced.
  const searchCache = useRef<{ term: string; results: Product[] } | null>(null)

  useEffect(() => {
    CategoriesService.getAll()
      .then(setCategories)
      .catch((error) => console.error('Error loading categories:', error))
  }, [])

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
          const results = await ProductsService.search(term)
          if (version !== requestVersion.current) return
          searchCache.current = { term, results }
        }
        const results = searchCache.current.results
        items = results.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)
        count = results.length
      } else {
        if (cursorsRef.current?.filters !== currentFilters) {
          cursorsRef.current = { filters: currentFilters, map: new Map() }
        }
        const response = await ProductsService.getPage(currentFilters, currentPage, cursorsRef.current.map)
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
    const version = ++requestVersion.current
    const timer = setTimeout(() => loadPage(filters, page, version), filters.search ? 300 : 0)
    return () => {
      clearTimeout(timer)
      if (requestVersion.current === version) requestVersion.current = version + 1
    }
  }, [filters, page, loadPage])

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
