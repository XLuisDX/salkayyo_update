import type { CatalogTranslations } from '@/lib/catalog'
import type { ProductVariants } from '@/lib/variants'
// User Types
export interface User {
  id: string
  name: string
  email: string
  verified: boolean
  createdAt: Date
  role?: 'user' | 'admin'
  newsletterSubscribed?: boolean
  preferredLanguage?: string
  emailVerifiedAt?: Date | null
}

export interface UserCreateData {
  name: string
  email: string
  password: string
  newsletterSubscribed?: boolean
  preferredLanguage?: string
}

export interface UserLoginData {
  email: string
  password: string
}

// Product Types
export interface Product {
  translations?: CatalogTranslations
  id: string
  title: string
  description: string
  price: number
  images: string[]
  categoryId: string
  stock: number
  reference?: string
  tags?: string[]
  isActive?: boolean
  featured?: boolean
  /** Marked by the admin to appear in the home page hero (see pickHeroProducts). */
  showInHero?: boolean
  /** Options the buyer picks from (e.g. colours); none when null/undefined. */
  variants?: ProductVariants | null
  /** Visible reviews only; both 0 when the product has none. */
  ratingCount: number
  ratingAverage: number
  createdAt: Date
  updatedAt?: Date
}

// Review Types
export interface Review {
  id: string
  productId: string
  userId: string
  authorName: string
  rating: number
  comment: string
  hidden: boolean
  /** The author had received the product when they last saved the review. */
  verifiedPurchase: boolean
  createdAt: Date
  updatedAt?: Date
}

export interface ProductCreateData {
  translations?: CatalogTranslations
  title: string
  description: string
  price: number
  images: string[]
  categoryId: string
  stock: number
  reference?: string
  tags?: string[]
  isActive?: boolean
  featured?: boolean
  showInHero?: boolean
  /** null removes the product's options. */
  variants?: ProductVariants | null
}

export interface ProductFilters {
  categoryId?: string
  search?: string
  minPrice?: number
  maxPrice?: number
  sortBy?: 'price-asc' | 'price-desc' | 'newest' | 'oldest'
  limit?: number
  page?: number
}

// Category Types
export interface Category {
  translations?: CatalogTranslations
  id: string
  name: string
  slug: string
  description?: string
  image?: string
  createdAt: Date
}

export interface CategoryCreateData {
  translations?: CatalogTranslations
  name: string
  slug: string
  description?: string
  image?: string
}

// Order Types
export type OrderStatus = 'pending' | 'paid' | 'shipped' | 'delivered' | 'cancelled'

export interface OrderItem {
  productId: string
  title: string
  /** The chosen option, in the order's language: variantLabel "Color", variant "Rojo". */
  variantId?: string
  variant?: string
  variantLabel?: string
  price: number
  quantity: number
  image: string
}

export interface RecipientData {
  fullName: string
  address: string
  city: string
  state: string
  zipCode: string
  country: string
  phone: string
  /** Cuban ID card number; only stored on guest orders (signed-in buyers keep it on their recipient). */
  reference?: string
}

export interface Order {
  id: string
  /** Empty on guest orders (placed without an account). */
  userId: string
  /** Placed without an account: no emails, only the admin can see it. */
  guest?: boolean
  items: OrderItem[]
  subtotal: number
  currency?: 'USD' | 'EUR'
  /** Where the buyer said they pay from; missing on orders placed before it was asked. */
  paymentLocation?: 'island' | 'abroad'
  taxRate?: number
  exchangeRate?: number
  tax: number
  /** Home delivery charged (USD); missing on orders placed before delivery fees. */
  deliveryFee?: number
  /** Municipality name the order is delivered to, e.g. "Palmira". */
  deliveryMunicipality?: string
  total: number
  status: OrderStatus
  paymentId?: string
  paymentMethod?: string
  inventoryReserved?: boolean
  recipientData: RecipientData
  createdAt: Date
  updatedAt?: Date
}

// Recipient Types
export interface Recipient {
  id: string
  userId: string
  fullName: string
  reference?: string
  address: string
  city: string
  state: string
  zipCode: string
  country: string
  phone: string
  /** Municipality id in Cienfuegos (see src/lib/delivery.ts); missing on older recipients. */
  municipality?: string
  isDefault?: boolean
  createdAt: Date
}

export interface RecipientCreateData {
  fullName: string
  reference?: string
  address: string
  city: string
  state: string
  zipCode: string
  country: string
  phone: string
  municipality?: string
  isDefault?: boolean
}

// Wholesale Types
export interface WholesaleRequest {
  id: string
  companyName: string
  contactName: string
  email: string
  phone: string
  message: string
  status: 'new' | 'contacted' | 'closed'
  createdAt: Date
}

export interface WholesaleRequestCreateData {
  companyName: string
  contactName: string
  email: string
  phone: string
  message: string
}

// Cart Types
export interface CartItem {
  product: Product
  quantity: number
  /** The chosen option when the product has options. */
  variantId?: string
}

export interface Cart {
  items: CartItem[]
  subtotal: number
  /** Products only: delivery is added at checkout once the recipient is chosen. */
  total: number
}

// API Response Types
export interface ApiResponse<T> {
  success: boolean
  data?: T
  error?: string
  message?: string
}

// Email Types
export interface EmailData {
  to: string
  subject: string
  template: 'order-confirmation' | 'verify-email' | 'reset-password' | 'admin-notification'
  data: Record<string, unknown>
}

