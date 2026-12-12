import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"
import { z } from "zod"

/** A Firestore document id received from a client: one path segment, never "." or "..". */
export const documentId = z.string().min(1).max(128).regex(/^[^/]+$/).refine(id => !['.', '..'].includes(id))

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * Stock tracking is paused for now: the `stockQuantity` field stays in Firestore,
 * but nothing shows it, no product is ever sold out, and orders don't reserve or
 * check stock. Set to true to bring all of that back.
 */
export const STOCK_TRACKING_ENABLED = false

/** Most units of one product a single order can carry (the order API's limit). */
export const MAX_ORDER_QUANTITY = 999

/** How many units of this product a buyer may put in their cart. */
export function purchasableStock(product: { stock: number }): number {
  return STOCK_TRACKING_ENABLED ? Math.min(product.stock, MAX_ORDER_QUANTITY) : MAX_ORDER_QUANTITY
}

/** Products with stock at or below this (but above 0) are flagged as low stock — i.e. fewer than 20 units. */
export const LOW_STOCK_THRESHOLD = 19

export function formatPrice(price: number, locale: string = 'en-US'): string {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: 'USD',
  }).format(price)
}

export function formatDate(date: Date | string, locale: string = 'en-US'): string {
  const d = typeof date === 'string' ? new Date(date) : date
  return new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(d)
}

export function generateId(): string {
  return Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15)
}

export function calculateTax(subtotal: number, taxRate: number = 0.09): number {
  return Math.round(Math.round(subtotal * 100) * taxRate) / 100
}

export function calculateTotal(subtotal: number, taxRate: number = 0.09): number {
  return subtotal + calculateTax(subtotal, taxRate)
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w ]+/g, '')
    .replace(/ +/g, '-')
}

export function truncate(text: string, length: number): string {
  if (text.length <= length) return text
  return text.substring(0, length) + '...'
}

export function debounce<Args extends unknown[]>(
  func: (...args: Args) => void,
  wait: number
): (...args: Args) => void {
  let timeout: NodeJS.Timeout | null = null

  return (...args: Args) => {
    if (timeout) clearTimeout(timeout)
    timeout = setTimeout(() => func(...args), wait)
  }
}

const HTML_ESCAPE_MAP: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
}

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => HTML_ESCAPE_MAP[char])
}

export function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message
  }
  if (typeof error === 'string') {
    return error
  }
  return 'An unknown error occurred'
}

// Firebase Auth error codes caused by normal user mistakes (wrong password, taken
// email, etc.), not application bugs. Used to avoid logging them as console errors.
const EXPECTED_AUTH_ERROR_CODES = new Set([
  'auth/invalid-credential',
  'auth/wrong-password',
  'auth/user-not-found',
  'auth/invalid-email',
  'auth/missing-password',
  'auth/email-already-in-use',
  'auth/weak-password',
  'auth/too-many-requests',
  'auth/user-disabled',
  'auth/invalid-action-code',
  'auth/expired-action-code',
])

export function isExpectedAuthError(error: unknown): boolean {
  const code = (error as { code?: string })?.code
  return !!code && EXPECTED_AUTH_ERROR_CODES.has(code)
}
