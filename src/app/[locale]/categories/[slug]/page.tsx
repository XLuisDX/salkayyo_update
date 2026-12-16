'use client'

import { catalogText } from '@/lib/catalog'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { decodeCategorySlug } from '@/lib/category-slug'
import { useLocale, useTranslations } from 'next-intl'
import { Link } from '@/i18n/routing'
import { Category, Product } from '@/types'
import { CategoriesService } from '@/services/categories.service'
import { ProductsService } from '@/services/products.service'
import { ProductGrid } from '@/components/products/ProductGrid'
import { PageHeader } from '@/components/common/PageHeader'
import { Button } from '@/components/ui/button'
import { Loading } from '@/components/common/Loading'
import { ArrowLeft } from 'lucide-react'

export default function CategoryPage() {
  const { slug } = useParams<{ slug: string }>()
  const locale = useLocale()
  const t = useTranslations('categories')
  const [category, setCategory] = useState<Category | null>(null)
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const loadCategory = async () => {
      try {
        const categoryData = await CategoriesService.getBySlug(decodeCategorySlug(slug))
        setCategory(categoryData)

        if (categoryData) {
          // No "Load more" control on this page yet — bounded to a generous cap
          // instead of an unlimited fetch. See progress.md for the follow-up.
          const productsData = await ProductsService.getByCategory(categoryData.id, 60)
          setProducts(productsData)
        }
      } catch (error) {
        console.error('Error loading category:', error)
      } finally {
        setLoading(false)
      }
    }

    if (slug) {
      loadCategory()
    }
  }, [slug])

  if (loading) {
    return <Loading />
  }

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

  return (
    <div className="container py-8">
      <Link href="/categories">
        <Button variant="ghost" className="mb-4 gap-2">
          <ArrowLeft className="h-4 w-4" />
          {t('all')}
        </Button>
      </Link>

      <PageHeader
        title={catalogText(category, locale).name}
        description={catalogText(category, locale).description || t('browseAllInCategory', { name: catalogText(category, locale).name })}
      />

      <ProductGrid products={products} />
    </div>
  )
}
