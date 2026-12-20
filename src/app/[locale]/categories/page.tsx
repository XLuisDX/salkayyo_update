import { setRequestLocale } from 'next-intl/server'
import { getCategories, orNull } from '@/lib/server/catalog'
import { CategoriesList } from './CategoriesList'

// Regenerated right away when the admin changes the catalog ("catalog" cache
// tag); the timed refresh is only a safety net.
export const revalidate = 300

interface CategoriesPageProps {
  params: Promise<{ locale: string }>
}

export default async function CategoriesPage({ params }: CategoriesPageProps) {
  const { locale } = await params
  setRequestLocale(locale)

  return <CategoriesList initialCategories={await orNull(getCategories())} />
}
