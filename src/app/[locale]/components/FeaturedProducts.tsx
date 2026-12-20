'use client'

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { motion } from "framer-motion";
import { ArrowRight, Sparkles } from "lucide-react";
import { Link } from "@/i18n/routing";
import { Product } from "@/types";
import { ProductGrid } from "@/components/products/ProductGrid";
import { Button } from "@/components/ui/button";
import { CatalogApi } from "@/services/catalog.api";
import { LogoWatermarks } from "@/components/common/LogoWatermarks";
import type { HomeContent } from '@/lib/home-content'

interface FeaturedProductsProps {
  content: HomeContent
  /** Read on the server; null if that failed, and the browser loads them instead. */
  initialProducts: Product[] | null
}

export function FeaturedProducts({ content, initialProducts }: FeaturedProductsProps) {
  const tCommon = useTranslations("common");
  const [products, setProducts] = useState<Product[]>(initialProducts ?? []);
  const [loading, setLoading] = useState(initialProducts === null);

  useEffect(() => {
    if (initialProducts !== null) return;
    CatalogApi.getFeatured(8)
      .then(setProducts)
      .catch((error) => console.error('Error fetching featured products:', error))
      .finally(() => setLoading(false));
  }, [initialProducts]);

  return (
    <section className="relative py-20 md:py-28 overflow-hidden">
      <LogoWatermarks />
      <div className="container relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12"
        >
          <div>
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: 0.1 }}
              className="flex items-center gap-2 mb-4"
            >
              <span className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-accent/10 text-accent text-sm font-medium">
                <Sparkles className="h-3.5 w-3.5" />
                {content.featuredBadge}
              </span>
            </motion.div>
            <h2 className="text-3xl md:text-4xl lg:text-5xl font-bold tracking-tight mb-3">
              {content.featuredTitle}
            </h2>
            <p className="text-muted-foreground text-lg max-w-md">
              {content.featuredSubtitle}
            </p>
          </div>
          <Link href="/products">
            <Button
              variant="outline"
              className="group gap-2 h-12 px-6 rounded-full border-border hover:border-accent hover:bg-accent hover:text-accent-foreground transition-all duration-300"
            >
              {tCommon("viewAll")}
              <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
            </Button>
          </Link>
        </motion.div>

        <ProductGrid products={products} loading={loading} skeletonCount={8} />
      </div>
    </section>
  );
}
