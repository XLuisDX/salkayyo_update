/*
 * Product options ("variants"): one named choice per product, such as the
 * colour of a hair clip. Every option has the product's price; each can point
 * at one of the product's photos and be switched off when it runs out.
 *
 * Kept free of runtime imports: the order API, the browser and the tests all
 * use these same rules.
 */

/** Text in both catalog languages; a blank side falls back to the other one. */
export interface VariantText {
  es: string
  en: string
}

export interface ProductVariant {
  /** Stable id, so renaming an option keeps it in carts. */
  id: string
  name: VariantText
  /** One of the product's image URLs, shown when this option is chosen. */
  image?: string
  available: boolean
}

export interface ProductVariants {
  /** What the choice is called: "Color", "Talla", "Aroma"… */
  label: VariantText
  options: ProductVariant[]
}

export const DEFAULT_VARIANT_LABEL: VariantText = { es: 'Color', en: 'Color' }
export const MAX_VARIANT_OPTIONS = 30
const MAX_ID_LENGTH = 64
const MAX_TEXT_LENGTH = 60

function cleanText(raw: unknown): VariantText {
  const value = (raw ?? {}) as Partial<Record<'es' | 'en', unknown>>
  const side = (text: unknown) => (typeof text === 'string' ? text.trim().slice(0, MAX_TEXT_LENGTH) : '')
  return { es: side(value.es), en: side(value.en) }
}

/**
 * Reads the `variants` field of a product document. Anything malformed is
 * dropped; a product without usable options has no variants (undefined).
 */
export function parseVariants(raw: unknown): ProductVariants | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const { label, options } = raw as { label?: unknown; options?: unknown }
  if (!Array.isArray(options)) return undefined

  const seen = new Set<string>()
  const clean: ProductVariant[] = []
  for (const option of options) {
    const id = typeof option?.id === 'string' ? option.id.trim() : ''
    const name = cleanText(option?.name)
    if (!id || id.length > MAX_ID_LENGTH || seen.has(id) || !(name.es || name.en)) continue
    seen.add(id)
    clean.push({
      id,
      name,
      ...(typeof option.image === 'string' && option.image ? { image: option.image } : {}),
      available: option.available !== false,
    })
    if (clean.length === MAX_VARIANT_OPTIONS) break
  }
  if (clean.length === 0) return undefined

  const parsedLabel = cleanText(label)
  return {
    label: parsedLabel.es || parsedLabel.en ? parsedLabel : DEFAULT_VARIANT_LABEL,
    options: clean,
  }
}

export function variantText(text: VariantText, locale: string): string {
  const preferred = locale === 'en' ? text.en : text.es
  return preferred || text.es || text.en
}

type WithVariants = { variants?: ProductVariants | null }

/** True when the buyer has to pick an option before buying. */
export function requiresVariant(product: WithVariants): boolean {
  return (product.variants?.options.length ?? 0) > 0
}

export function findVariant(product: WithVariants, variantId: string | undefined): ProductVariant | undefined {
  if (!variantId) return undefined
  return product.variants?.options.find(option => option.id === variantId)
}

/**
 * Whether this product can be bought with this choice: products with options
 * need an available one; products without options take no choice at all.
 */
export function isPurchasableChoice(product: WithVariants, variantId: string | undefined): boolean {
  if (!requiresVariant(product)) return variantId === undefined
  return findVariant(product, variantId)?.available === true
}

/** False only when the product has options and every one is switched off. */
export function hasAvailableVariant(product: WithVariants): boolean {
  return !requiresVariant(product) || product.variants!.options.some(option => option.available)
}

/** Identifies a cart line: the same product in two colours is two lines. */
export function cartLineKey(productId: string, variantId?: string): string {
  return variantId ? `${productId}::${variantId}` : productId
}

/** "Hair clips (Color: Rojo)" — how an ordered item reads in messages and emails. */
export function orderItemLabel(item: { title: string; variant?: string; variantLabel?: string }): string {
  if (!item.variant) return item.title
  return `${item.title} (${item.variantLabel ? `${item.variantLabel}: ` : ''}${item.variant})`
}
