import { MAX_ORDER_QUANTITY } from '@/lib/utils'
import type { CartItem } from '@/types'

/*
 * Cart and wishlist storage on this device, kept apart per account so that
 * signing out of account A and into account B never shows A's cart or merges
 * A's wishlist into B. The guest (signed out) has its own slot; whatever a guest
 * adds moves into the account they sign in to, once.
 */

/** The parts of window.localStorage we use (an in-memory stand-in in tests). */
export interface KeyValueStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

/** Shared keys used before carts were per account; they may hold another account's data. */
const LEGACY_CART_KEY = 'salkayyo_cart'
const LEGACY_WISHLIST_KEY = 'salkayyo_wishlist'
const GUEST_WISHLIST_KEY = 'salkayyo_wishlist:guest'

export function cartStorageKey(ownerId: string | null): string {
  return `salkayyo_cart:${ownerId ?? 'guest'}`
}

function parseJson(raw: string | null): unknown {
  if (!raw) return null
  try {
    return JSON.parse(raw)
  } catch {
    return null
  }
}

function readItems(storage: KeyValueStorage, key: string): CartItem[] {
  const items = (parseJson(storage.getItem(key)) as { items?: unknown } | null)?.items
  if (!Array.isArray(items)) return []
  return items.filter((entry): entry is CartItem =>
    typeof entry?.product?.id === 'string' && Number.isSafeInteger(entry?.quantity) && entry.quantity > 0 &&
    (entry.variantId === undefined || (typeof entry.variantId === 'string' && entry.variantId !== '')))
}

export function saveCartForOwner(storage: KeyValueStorage, ownerId: string | null, items: CartItem[]): void {
  storage.setItem(cartStorageKey(ownerId), JSON.stringify({ items }))
}

/**
 * Account items first; a guest's units of the same product (and same option)
 * are added on top, up to the order limit.
 */
export function mergeCartItems(account: CartItem[], guest: CartItem[]): CartItem[] {
  const merged = account.map(entry => ({ ...entry }))
  for (const entry of guest) {
    const existing = merged.find(candidate =>
      candidate.product.id === entry.product.id && candidate.variantId === entry.variantId)
    if (existing) existing.quantity = Math.min(existing.quantity + entry.quantity, MAX_ORDER_QUANTITY)
    else merged.push({ ...entry, quantity: Math.min(entry.quantity, MAX_ORDER_QUANTITY) })
  }
  return merged
}

/**
 * The cart to show for `ownerId` (null = signed out). Signing in also takes over
 * the guest cart. The old shared cart goes to whoever is signed in when it is
 * first seen (their own session) and is dropped otherwise, since it may belong
 * to an account that signed out.
 */
export function loadCartForOwner(storage: KeyValueStorage, ownerId: string | null): CartItem[] {
  const legacy = readItems(storage, LEGACY_CART_KEY)
  storage.removeItem(LEGACY_CART_KEY)
  if (ownerId === null) return readItems(storage, cartStorageKey(null))

  const guestKey = cartStorageKey(null)
  const items = mergeCartItems(
    mergeCartItems(readItems(storage, cartStorageKey(ownerId)), legacy),
    readItems(storage, guestKey),
  )
  saveCartForOwner(storage, ownerId, items)
  storage.removeItem(guestKey)
  return items
}

/** Wishlist saved on this device while signed out (the old shared list is dropped). */
export function readGuestWishlist(storage: KeyValueStorage): string[] {
  storage.removeItem(LEGACY_WISHLIST_KEY)
  const ids = parseJson(storage.getItem(GUEST_WISHLIST_KEY))
  return Array.isArray(ids) ? ids.filter((id): id is string => typeof id === 'string') : []
}

export function writeGuestWishlist(storage: KeyValueStorage, ids: string[]): void {
  storage.setItem(GUEST_WISHLIST_KEY, JSON.stringify(ids))
}

/** On sign in: the guest wishlist to merge into the account, removed from the device. */
export function takeGuestWishlist(storage: KeyValueStorage): string[] {
  const ids = readGuestWishlist(storage)
  storage.removeItem(GUEST_WISHLIST_KEY)
  return ids
}
