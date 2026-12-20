'use client'

import { catalogText } from '@/lib/catalog'

import { useEffect, useState } from 'react'
import Image from 'next/image'
import { useLocale, useTranslations } from 'next-intl'
import { motion, AnimatePresence } from 'framer-motion'
import { ShoppingCart, Heart, Share2, Minus, Plus, ChevronLeft, ChevronRight, ArrowLeft, PenLine } from 'lucide-react'
import { Link } from '@/i18n/routing'
import { Product } from '@/types'
import { CatalogApi } from '@/services/catalog.api'
import { pickRelated, RELATED_PRODUCTS_SHOWN } from '@/lib/catalog-data'
import { ReviewsService } from '@/services/reviews.service'
import { StarRating } from '@/components/reviews/StarRating'
import { ReviewSummary } from '@/components/reviews/ReviewSummary'
import { ReviewList } from '@/components/reviews/ReviewList'
import { ReviewForm } from '@/components/reviews/ReviewForm'
import { useAuth } from '@/context/AuthContext'
import { useCart } from '@/context/CartContext'
import { useWishlist } from '@/context/WishlistContext'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ProductGrid } from '@/components/products/ProductGrid'
import { ProductWatermark } from '@/components/products/ProductWatermark'
import { Loading } from '@/components/common/Loading'
import { cn, formatPrice, purchasableStock, STOCK_TRACKING_ENABLED } from '@/lib/utils'
import { findVariant, hasAvailableVariant, requiresVariant, variantText, type ProductVariant } from '@/lib/variants'
import { toast } from 'sonner'

export interface ProductDetailData {
  product: Product | null
  /** Other products of the same category, at most RELATED_PRODUCTS_SHOWN. */
  related: Product[]
}

async function loadProductDetail(id: string): Promise<ProductDetailData> {
  const product = await CatalogApi.getProduct(id)
  const related = product?.categoryId
    ? pickRelated(product, await CatalogApi.getCategoryProducts(product.categoryId, RELATED_PRODUCTS_SHOWN + 1))
    : []
  return { product, related }
}

interface ProductDetailProps {
  productId: string
  /** Read on the server; null if that failed, and the browser loads it instead. */
  initialData: ProductDetailData | null
}

export function ProductDetail({ productId, initialData }: ProductDetailProps) {
  const t = useTranslations('products')
  const tCart = useTranslations('cart')
  const tWishlist = useTranslations('wishlist')
  const { addToCart } = useCart()
  const { toggleWishlist, isInWishlist } = useWishlist()
  const [product, setProduct] = useState<Product | null>(initialData?.product ?? null)
  const [relatedProducts, setRelatedProducts] = useState<Product[]>(initialData?.related ?? [])
  const [loading, setLoading] = useState(initialData === null)
  const [quantity, setQuantity] = useState(1)
  const [selectedImageIndex, setSelectedImageIndex] = useState(0)
  const [selectedVariantId, setSelectedVariantId] = useState<string | undefined>(undefined)
  const tReviews = useTranslations('reviews')
  const locale = useLocale()
  const { user } = useAuth()
  const [activeTab, setActiveTab] = useState('description')
  const [reviewFormOpen, setReviewFormOpen] = useState(false)
  // null = unknown / signed out: the "write a review" button stays hidden.
  const [reviewAccess, setReviewAccess] = useState<{ canReview: boolean; hasReview: boolean } | null>(null)
  const reviewButton = user ? reviewAccess : null
  const [distribution, setDistribution] = useState<Record<number, number> | null>(null)
  const [reviewsVersion, setReviewsVersion] = useState(0)

  useEffect(() => {
    let cancelled = false
    CatalogApi.getReviewDistribution(productId)
      .then(result => !cancelled && setDistribution(result))
      .catch(error => console.error('Error loading rating breakdown:', error))
    return () => { cancelled = true }
  }, [productId, reviewsVersion])

  // Signed out: hidden (see `reviewButton`), whatever an earlier user left here.
  useEffect(() => {
    if (!user) return
    let cancelled = false
    ReviewsService.getEligibility(productId)
      .then(result => !cancelled && setReviewAccess({ canReview: result.canReview, hasReview: !!result.review }))
      .catch(() => !cancelled && setReviewAccess(null))
    return () => { cancelled = true }
  }, [productId, user, reviewsVersion])

  const handleReviewSaved = async () => {
    setReviewsVersion(version => version + 1)
    const fresh = await CatalogApi.getProduct(productId).catch(() => null)
    if (fresh) setProduct(fresh)
  }

  useEffect(() => {
    if (initialData !== null) return
    loadProductDetail(productId)
      .then(({ product, related }) => {
        setProduct(product)
        setRelatedProducts(related)
      })
      .catch((error) => console.error('Error loading product:', error))
      .finally(() => setLoading(false))
  }, [productId, initialData])

  const availableVariants = product?.variants?.options.filter(option => option.available) ?? []
  // The buyer's pick, if still available; a single available option is picked for them.
  const chosenVariant = (product && findVariant(product, selectedVariantId)?.available
    ? findVariant(product, selectedVariantId)
    : undefined) ?? (availableVariants.length === 1 ? availableVariants[0] : undefined)

  const handleChooseVariant = (variant: ProductVariant) => {
    if (!product || !variant.available) return
    setSelectedVariantId(variant.id)
    const imageIndex = variant.image ? product.images.indexOf(variant.image) : -1
    if (imageIndex >= 0) setSelectedImageIndex(imageIndex)
  }

  const handleAddToCart = () => {
    if (!product) return
    const variantId = requiresVariant(product) ? chosenVariant?.id : undefined
    if (requiresVariant(product) && !variantId) return
    addToCart(product, quantity, variantId)
    toast.success(tCart('addedToCart'))
  }

  const handleToggleWishlist = () => {
    if (!product) return
    const wasLiked = isInWishlist(product.id)
    toggleWishlist(product.id)
    toast.success(wasLiked ? tWishlist('removed') : tWishlist('added'))
  }

  const handleShare = async () => {
    if (!product) return

    try {
      await navigator.clipboard.writeText(window.location.href)
      toast.success(t('linkCopied'))
    } catch (error) {
      console.error('Error copying product link:', error)
      toast.error(t('shareError'))
    }
  }

  const handlePrevImage = () => {
    setSelectedImageIndex((prev) =>
      prev === 0 ? (product?.images.length || 1) - 1 : prev - 1
    )
  }

  const handleNextImage = () => {
    setSelectedImageIndex((prev) =>
      prev === (product?.images.length || 1) - 1 ? 0 : prev + 1
    )
  }

  if (loading) {
    return <Loading />
  }

  if (!product) {
    return (
      <div className="container py-16 text-center">
        <h1 className="text-2xl font-bold mb-4">{t('notFound')}</h1>
        <Link href="/products">
          <Button>{t('backToProducts')}</Button>
        </Link>
      </div>
    )
  }

  const maxQuantity = purchasableStock(product)
  const isOutOfStock = maxQuantity <= 0 || !hasAvailableVariant(product)
  const variantLabel = product.variants ? variantText(product.variants.label, locale) : ''
  const needsChoice = requiresVariant(product) && !chosenVariant

  return (
    <div className="container py-8">
      <Link href="/products">
        <Button variant="ghost" className="mb-4 gap-2">
          <ArrowLeft className="h-4 w-4" />
          {t('backToProducts')}
        </Button>
      </Link>

      <div className="grid lg:grid-cols-2 gap-12 mb-16">
        {/* Product Images */}
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          className="space-y-4"
        >
          <div className="relative aspect-square rounded-2xl overflow-hidden bg-muted">
            <AnimatePresence mode="wait">
              <motion.div
                key={selectedImageIndex}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0"
              >
                {product.images && product.images.length > 0 ? (
                  <Image
                    src={product.images[selectedImageIndex]}
                    alt={catalogText(product, locale).name}
                    fill
                    sizes="(max-width: 1024px) 100vw, 50vw"
                    className="object-cover"
                    priority
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <span className="text-muted-foreground">{t('noImage')}</span>
                  </div>
                )}
              </motion.div>
            </AnimatePresence>

            {/* Outside the fading image so it stays put when switching photos */}
            {product.images && product.images.length > 0 && (
              <ProductWatermark className="bottom-3 right-3 w-[16%] max-w-[112px]" size={112} />
            )}

            {product.images && product.images.length > 1 && (
              <>
                <Button
                  variant="secondary"
                  size="icon"
                  className="absolute left-4 top-1/2 -translate-y-1/2 rounded-full"
                  onClick={handlePrevImage}
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button
                  variant="secondary"
                  size="icon"
                  className="absolute right-4 top-1/2 -translate-y-1/2 rounded-full"
                  onClick={handleNextImage}
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </>
            )}
          </div>

          {product.images && product.images.length > 1 && (
            <div className="flex gap-2 overflow-x-auto pb-2">
              {product.images.map((image, index) => (
                <button
                  key={index}
                  onClick={() => setSelectedImageIndex(index)}
                  className={`relative w-20 h-20 rounded-lg overflow-hidden flex-shrink-0 border-2 transition-colors ${
                    selectedImageIndex === index
                      ? 'border-primary'
                      : 'border-transparent'
                  }`}
                >
                  <Image
                    src={image}
                    alt={`${catalogText(product, locale).name} ${index + 1}`}
                    fill
                    sizes="80px"
                    className="object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </motion.div>

        {/* Product Info */}
        <motion.div
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          className="space-y-6"
        >
          <div>
            {product.featured && <Badge className="mb-2">Featured</Badge>}
            <h1 className="text-3xl font-bold">{catalogText(product, locale).name}</h1>
            {product.ratingCount > 0 && (
              <a href="#reviews" onClick={() => setActiveTab('reviews')} className="mt-2 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
                <StarRating value={product.ratingAverage} size="sm" />
                <span>
                  {tReviews('outOf', { average: product.ratingAverage.toLocaleString(locale) })} · {tReviews('count', { count: product.ratingCount })}
                </span>
              </a>
            )}
          </div>

          <div className="flex items-baseline gap-4">
            <span className="text-4xl font-bold">{formatPrice(product.price)}</span>
            {STOCK_TRACKING_ENABLED && !isOutOfStock && (
              <Badge variant="secondary">
                {product.stock} {t('inStock').toLowerCase()}
              </Badge>
            )}
            {isOutOfStock && <Badge variant="destructive">{t('outOfStock')}</Badge>}
          </div>

          <Separator />

          <p className="text-muted-foreground leading-relaxed">
            {catalogText(product, locale).description}
          </p>

          <Separator />

          {product.variants && (
            <div className="space-y-3">
              <p className="font-medium">
                {variantLabel}
                {chosenVariant && (
                  <span className="font-normal text-muted-foreground">: {variantText(chosenVariant.name, locale)}</span>
                )}
              </p>
              <div role="radiogroup" aria-label={variantLabel} className="flex flex-wrap gap-2">
                {product.variants.options.map((option) => {
                  const name = variantText(option.name, locale)
                  const selected = chosenVariant?.id === option.id
                  return (
                    <button
                      key={option.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      aria-label={option.available ? name : t('variantSoldOut', { name })}
                      title={option.available ? undefined : t('variantSoldOut', { name })}
                      disabled={!option.available}
                      onClick={() => handleChooseVariant(option)}
                      className={cn(
                        'inline-flex items-center gap-2 rounded-full border py-1.5 pl-1.5 pr-4 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                        !option.image && 'pl-4',
                        selected
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-border hover:border-foreground/40',
                        !option.available && 'cursor-not-allowed opacity-50 line-through'
                      )}
                    >
                      {option.image && (
                        <span className="relative h-7 w-7 overflow-hidden rounded-full bg-muted">
                          <Image src={option.image} alt="" fill sizes="28px" className="object-cover" />
                        </span>
                      )}
                      {name}
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {!isOutOfStock && (
            <div className="space-y-4">
              <div className="flex items-center gap-4">
                <span className="font-medium">{t('quantity')}:</span>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() => setQuantity(Math.max(1, quantity - 1))}
                    disabled={quantity <= 1}
                  >
                    <Minus className="h-4 w-4" />
                  </Button>
                  <span className="w-12 text-center font-medium">{quantity}</span>
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() => setQuantity(Math.min(maxQuantity, quantity + 1))}
                    disabled={quantity >= maxQuantity}
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              <div className="flex gap-4">
                <Button
                  size="lg"
                  className="flex-1 gap-2"
                  onClick={handleAddToCart}
                  disabled={needsChoice}
                >
                  <ShoppingCart className="h-5 w-5" />
                  {needsChoice ? t('chooseVariant', { label: variantLabel.toLowerCase() }) : t('addToCart')}
                </Button>
                <Button
                  size="lg"
                  variant="outline"
                  onClick={handleToggleWishlist}
                >
                  <Heart
                    className={`h-5 w-5 ${
                      isInWishlist(product.id) ? 'fill-red-500 text-red-500' : ''
                    }`}
                  />
                </Button>
                <Button size="lg" variant="outline" onClick={handleShare}>
                  <Share2 className="h-5 w-5" />
                </Button>
              </div>
            </div>
          )}

          <Separator />

          <Tabs value={activeTab} onValueChange={setActiveTab} id="reviews" className="scroll-mt-24">
            <TabsList>
              <TabsTrigger value="description">{t('description')}</TabsTrigger>
              <TabsTrigger value="details">{t('details')}</TabsTrigger>
              <TabsTrigger value="reviews">{t('reviews')}</TabsTrigger>
            </TabsList>
            <TabsContent value="description" className="pt-4">
              <p className="text-muted-foreground">{catalogText(product, locale).description}</p>
            </TabsContent>
            <TabsContent value="details" className="pt-4">
              <div className="space-y-2">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">SKU</span>
                  <span className="font-medium">{product.id}</span>
                </div>
                {STOCK_TRACKING_ENABLED && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">{t('stock')}</span>
                    <span className="font-medium">{product.stock}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{t('category')}</span>
                  <span className="font-medium">{product.categoryId}</span>
                </div>
              </div>
            </TabsContent>
            <TabsContent value="reviews" className="space-y-6 pt-4">
              {product.ratingCount > 0 && (
                <ReviewSummary average={product.ratingAverage} count={product.ratingCount} distribution={distribution} />
              )}
              {reviewButton && (reviewButton.canReview || reviewButton.hasReview) && (
                <Button variant="outline" className="gap-2" onClick={() => setReviewFormOpen(true)}>
                  <PenLine className="h-4 w-4" />
                  {reviewButton.hasReview ? tReviews('edit') : tReviews('write')}
                </Button>
              )}
              <ReviewList productId={product.id} refreshKey={reviewsVersion} />
              <ReviewForm
                productId={product.id}
                productTitle={catalogText(product, locale).name}
                open={reviewFormOpen}
                onOpenChange={setReviewFormOpen}
                onSaved={handleReviewSaved}
              />
            </TabsContent>
          </Tabs>
        </motion.div>
      </div>

      {/* Related Products */}
      {relatedProducts.length > 0 && (
        <section>
          <h2 className="text-2xl font-bold mb-6">{t('related')}</h2>
          <ProductGrid products={relatedProducts} />
        </section>
      )}
    </div>
  )
}
