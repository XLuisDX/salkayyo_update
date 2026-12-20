'use client'

import { catalogText } from '@/lib/catalog'

import { useEffect, useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { Link } from '@/i18n/routing'
import { Category, Product } from '@/types'
import { CatalogApi } from '@/services/catalog.api'
import { CATEGORY_PRODUCTS_LIMIT } from '@/lib/catalog-data'
import { ProductGrid } from '@/components/products/ProductGrid'
import { PageHeader } from '@/components/common/PageHeader'
import { Button } from '@/components/ui/button'
import { Loading } from '@/components/common/Loading'
import { ArrowLeft } from 'lucide-react'

export interface CategoryData {
  category: Category | null
  products: Product[]
}

interface CategoryViewProps {
  slug: string
  /** Read on the server; null if that failed, and the browser loads it instead. */
  initialData: CategoryData | null
}

async function loadCategory(slug: string): Promise<CategoryData> {
  const category = (await CatalogApi.getCategories()).find((c) => c.slug === slug) ?? null
  const products = category ? await CatalogApi.getCategoryProducts(category.id, CATEGORY_PRODUCTS_LIMIT) : []
  return { category, products }
}

export function CategoryView({ slug, initialData }: CategoryViewProps) {
  const locale = useLocale()
  const t = useTranslations('categories')
  const [data, setData] = useState<CategoryData | null>(initialData)
  const [loading, setLoading] = useState(initialData === null)

  useEffect(() => {
    if (initialData !== null) return
    loadCategory(slug)
      .then(setData)
      .catch((error) => console.error('Error loading category:', error))
      .finally(() => setLoading(false))
  }, [slug, initialData])

  if (loading) {
    return <Loading />
  }

  const category = data?.category
  if (!category) {
    return (
      <div className="container py-16 text-center">
        <h1 className="text-2xl font-bold mb-4">{t('notFound')}</h1>
        <Link href="/categories">
          <Button>{t('backToCategories')}</Button>
        </Link>
      </div>
    )
  }

  const text = catalogText(category, locale)

  return (
    <div className="container py-8">
      <Link href="/categories">
        <Button variant="ghost" className="mb-4 gap-2">
          <ArrowLeft className="h-4 w-4" />
          {t('all')}
        </Button>
      </Link>

      <PageHeader
        title={text.name}
        description={text.description || t('browseAllInCategory', { name: text.name })}
      />

      <ProductGrid products={data.products} />
    </div>
  )
}
