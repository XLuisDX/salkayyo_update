import { Metadata } from 'next'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { resolveHomeContent } from '@/lib/home-content-defaults'
import { getStoredHomeContent } from '@/lib/server/home-content'
import { getCategories, getFeaturedProducts, getHeroProducts, orNull } from '@/lib/server/catalog'
import { HeroSection } from './components/HeroSection'
import { FeaturedProducts } from './components/FeaturedProducts'
import { CategoriesSection } from './components/CategoriesSection'
import { NewsletterSection } from './components/NewsletterSection'

// Saving in Admin → Home page regenerates this page right away (revalidatePath),
// and so does any catalog change (the "catalog" cache tag); the timed refresh
// is only a safety net.
export const revalidate = 300

interface HomePageProps {
  params: Promise<{ locale: string }>
}

export async function generateMetadata({ params }: HomePageProps): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'seo' })

  return {
    title: {
      absolute: "Tienda Salkayyo",
    },
    description: t("siteDescription"),
    alternates: { canonical: `/${locale}` },
  };
}

export default async function HomePage({ params }: HomePageProps) {
  const { locale } = await params
  setRequestLocale(locale)
  const [storedContent, categories, featured, heroProducts] = await Promise.all([
    getStoredHomeContent(),
    orNull(getCategories()),
    orNull(getFeaturedProducts(8)),
    orNull(getHeroProducts(4)),
  ])
  const content = resolveHomeContent(storedContent, locale)

  return (
    <div className="flex flex-col">
      <section className="pt-6 pb-8">
        <HeroSection content={content} products={heroProducts ?? []} categories={categories ?? []} />
      </section>
      <CategoriesSection content={content} initialCategories={categories} />
      <FeaturedProducts content={content} initialProducts={featured} />
      <NewsletterSection content={content} />
    </div>
  )
}
