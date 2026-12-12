import { Metadata } from 'next'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { resolveHomeContent } from '@/lib/home-content-defaults'
import { getStoredHomeContent } from '@/lib/server/home-content'
import { HeroSection } from './components/HeroSection'
import { FeaturedProducts } from './components/FeaturedProducts'
import { CategoriesSection } from './components/CategoriesSection'
import { NewsletterSection } from './components/NewsletterSection'

// Saving in Admin → Home page regenerates this page right away (revalidatePath);
// the hourly refresh is only a safety net.
export const revalidate = 3600

interface HomePageProps {
  params: Promise<{ locale: string }>
}

export async function generateMetadata({ params }: HomePageProps): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'seo' })

  return {
    title: {
      absolute: "Salkayyo Store",
    },
    description: t("siteDescription"),
    alternates: { canonical: `/${locale}` },
  };
}

export default async function HomePage({ params }: HomePageProps) {
  const { locale } = await params
  setRequestLocale(locale)
  const content = resolveHomeContent(await getStoredHomeContent(), locale)

  return (
    <div className="flex flex-col">
      <section className="pt-6 pb-8">
        <HeroSection content={content} />
      </section>
      <CategoriesSection content={content} />
      <FeaturedProducts content={content} />
      <NewsletterSection content={content} />
    </div>
  )
}
