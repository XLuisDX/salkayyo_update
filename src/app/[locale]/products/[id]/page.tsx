import { setRequestLocale } from 'next-intl/server'
import { pickRelated, RELATED_PRODUCTS_SHOWN } from '@/lib/catalog-data'
import { documentId } from '@/lib/validation'
import { getCategoryProducts, getProduct, orNull } from '@/lib/server/catalog'
import { ProductDetail, type ProductDetailData } from './ProductDetail'

// Each product page is built on its first visit and kept (ISR); it is rebuilt
// right away when the catalog changes ("catalog" cache tag: admin edits, new
// orders, reviews).
export const revalidate = 300

export function generateStaticParams() {
  return []
}

interface ProductPageProps {
  params: Promise<{ locale: string; id: string }>
}

async function readProduct(id: string): Promise<ProductDetailData> {
  const product = documentId.safeParse(id).success ? await getProduct(id) : null
  const related = product?.categoryId
    ? pickRelated(product, await getCategoryProducts(product.categoryId, RELATED_PRODUCTS_SHOWN + 1))
    : []
  return { product, related }
}

export default async function ProductPage({ params }: ProductPageProps) {
  const { locale, id } = await params
  setRequestLocale(locale)

  return <ProductDetail productId={id} initialData={await orNull(readProduct(id))} />
}
