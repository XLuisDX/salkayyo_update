'use client'

import Image from 'next/image'
import { useLocale } from 'next-intl'
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowUpRight } from 'lucide-react'
import { Link } from '@/i18n/routing'
import { catalogText } from '@/lib/catalog'
import { formatPrice } from '@/lib/utils'
import type { Category, Product } from '@/types'

interface HeroProductMosaicProps {
  /** Newest first, one per category where possible (see pickHeroProducts). */
  products: Product[]
  categories: Category[]
}

/**
 * The hero's product mosaic: two columns of product cards, the second one set
 * lower, each card linking to its product. Cards are light so the photos (shot
 * on white or light grey) blend in, against the hero's dark background.
 */
export function HeroProductMosaic({ products, categories }: HeroProductMosaicProps) {
  const locale = useLocale()
  const reduceMotion = useReducedMotion()
  const categoryName = (id: string) => {
    const category = categories.find(c => c.id === id)
    return category ? catalogText(category, locale).name : ''
  }
  const columns = [products.filter((_, i) => i % 2 === 0), products.filter((_, i) => i % 2 === 1)]

  return (
    <div className="relative grid w-full max-w-[440px] grid-cols-2 gap-3 md:gap-4">
      {columns.map((column, c) => (
        <motion.div
          key={c}
          className={c === 1 ? 'flex flex-col gap-3 pt-8 md:gap-4 md:pt-12' : 'flex flex-col gap-3 md:gap-4'}
          animate={reduceMotion ? undefined : { y: c === 0 ? [0, -8, 0] : [0, 8, 0] }}
          transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut' }}
        >
          {column.map((product, i) => {
            const name = catalogText(product, locale).name
            const category = categoryName(product.categoryId)
            return (
              <motion.div
                key={product.id}
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.2 + (i * 2 + c) * 0.12 }}
              >
                <Link
                  href={`/products/${product.id}`}
                  className="group block overflow-hidden rounded-3xl bg-[#18242F] shadow-2xl shadow-black/40 ring-1 ring-white/10 transition-transform duration-500 hover:-translate-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#99FF00]"
                >
                  {/* Product photos are square, so the photo fills the tile without cropping */}
                  <div className="relative aspect-square overflow-hidden bg-[#F2F3EE]">
                    <Image
                      src={product.images[0]}
                      alt={name}
                      fill
                      sizes="(min-width: 768px) 210px, 45vw"
                      className="object-cover transition-transform duration-500 group-hover:scale-105"
                      priority={i === 0}
                    />
                    <span className="absolute left-2.5 top-2.5 rounded-full bg-[#101820] px-2.5 py-1 text-xs font-bold text-[#99FF00] md:text-sm">
                      {formatPrice(product.price)}
                    </span>
                    <span className="absolute right-2.5 top-2.5 flex h-7 w-7 items-center justify-center rounded-full bg-[#101820] text-[#99FF00] opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100 md:h-8 md:w-8">
                      <ArrowUpRight className="h-4 w-4" />
                    </span>
                  </div>
                  <div className="px-3 py-2.5 md:px-4 md:py-3">
                    {category && (
                      <p className="truncate text-[9px] font-semibold uppercase tracking-[0.14em] text-[#99FF00]/80 md:text-[10px]">
                        {category}
                      </p>
                    )}
                    <p className="truncate text-xs font-semibold text-white md:text-sm">{name}</p>
                  </div>
                </Link>
              </motion.div>
            )
          })}
        </motion.div>
      ))}
    </div>
  )
}
