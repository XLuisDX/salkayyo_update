'use client'

import { catalogText } from '@/lib/catalog'

import { useEffect, useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import Image from 'next/image'
import { motion } from 'framer-motion'
import { ArrowRight } from 'lucide-react'
import { Link } from '@/i18n/routing'
import { Category } from '@/types'
import { CatalogApi } from '@/services/catalog.api'
import { Card, CardContent } from '@/components/ui/card'
import { PageHeader } from '@/components/common/PageHeader'
import { Skeleton } from '@/components/ui/skeleton'
import { LogoWatermarks } from '@/components/common/LogoWatermarks'

interface CategoriesListProps {
  /** Read on the server; null if that failed, and the browser loads them instead. */
  initialCategories: Category[] | null
}

export function CategoriesList({ initialCategories }: CategoriesListProps) {
  const locale = useLocale()
  const t = useTranslations('categories')
  const [categories, setCategories] = useState<Category[]>(initialCategories ?? [])
  const [loading, setLoading] = useState(initialCategories === null)

  useEffect(() => {
    if (initialCategories !== null) return
    CatalogApi.getCategories()
      .then(setCategories)
      .catch((error) => console.error('Error loading categories:', error))
      .finally(() => setLoading(false))
  }, [initialCategories])

  return (
    <div className="relative overflow-hidden">
      <LogoWatermarks />
      <div className="container relative z-10 py-8">
      <PageHeader
        title={t('all')}
        description={t('pageSubtitle')}
      />

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-64 rounded-xl" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {categories.map((category, index) => (
            <motion.div
              key={category.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
            >
              <Link href={`/categories/${category.slug}`}>
                <Card className="overflow-hidden group cursor-pointer h-64">
                  <CardContent className="p-0 h-full relative">
                    {category.image ? (
                      <Image
                        src={category.image}
                        alt={catalogText(category, locale).name}
                        fill
                        sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw"
                        className="object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-primary/20 to-primary/5 flex items-center justify-center">
                        <span className="text-6xl font-bold text-primary/30">
                          {catalogText(category, locale).name.charAt(0)}
                        </span>
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent" />
                    <div className="absolute bottom-0 left-0 right-0 p-6">
                      <h3 className="text-2xl font-bold text-white mb-2">
                        {catalogText(category, locale).name}
                      </h3>
                      {catalogText(category, locale).description && (
                        <p className="text-white/80 text-sm line-clamp-2 mb-3">
                          {catalogText(category, locale).description}
                        </p>
                      )}
                      <span className="inline-flex items-center gap-2 text-white/90 text-sm font-medium group-hover:text-white transition-colors">
                        {t('viewProducts')}
                        <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                      </span>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            </motion.div>
          ))}
        </div>
      )}
      </div>
    </div>
  )
}
