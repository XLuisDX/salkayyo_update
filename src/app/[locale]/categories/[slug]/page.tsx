import { setRequestLocale } from 'next-intl/server'
import { decodeCategorySlug } from '@/lib/category-slug'
import { CATEGORY_PRODUCTS_LIMIT } from '@/lib/catalog-data'
import { getCategoryBySlug, getCategoryProducts, orNull } from '@/lib/server/catalog'
import { CategoryView, type CategoryData } from './CategoryView'

// Each category page is built on its first visit and kept (ISR); it is rebuilt
// right away when the admin changes the catalog ("catalog" cache tag).
export const revalidate = 300

export function generateStaticParams() {
  return []
}

interface CategoryPageProps {
  params: Promise<{ locale: string; slug: string }>
}

async function readCategory(slug: string): Promise<CategoryData> {
  const category = await getCategoryBySlug(slug)
  const products = category ? await getCategoryProducts(category.id, CATEGORY_PRODUCTS_LIMIT) : []
  return { category, products }
}

export default async function CategoryPage({ params }: CategoryPageProps) {
  const { locale, slug } = await params
  setRequestLocale(locale)
  const decoded = decodeCategorySlug(slug)

  return <CategoryView slug={decoded} initialData={await orNull(readCategory(decoded))} />
}
