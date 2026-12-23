'use client'

import {
  createContext,
  useContext,
  useEffect,
  useState,
  useRef,
  ReactNode,
  useCallback,
  startTransition,
} from 'react'
import { useAuth } from './AuthContext'
import { WishlistService } from '@/services/wishlist.service'
import { CatalogApi } from '@/services/catalog.api'
import type { Product } from '@/types'
import { readGuestWishlist, takeGuestWishlist, writeGuestWishlist } from '@/lib/cart-storage'

interface WishlistContextType {
  wishlist: string[]
  products: Product[]
  loading: boolean
  toggleWishlist: (productId: string) => void
  removeFromWishlist: (productId: string) => void
  clearWishlist: () => void
  isInWishlist: (productId: string) => boolean
  getWishlistCount: () => number
}

const WishlistContext = createContext<WishlistContextType | undefined>(undefined)

export function WishlistProvider({ children }: { children: ReactNode }) {
  const { user, loading: authLoading } = useAuth()
  const [wishlist, setWishlist] = useState<string[]>([])
  const [inventory, setInventory] = useState(new Map<string, Product | null>())
  const [loadedUserId, setLoadedUserId] = useState<string | null>(null)
  const [isInitialized, setIsInitialized] = useState(false)
  // Tracks the userId we've already synced/merged with Firestore, so we only
  // merge once per login rather than on every re-render.
  const syncedUserIdRef = useRef<string | null>(null)

  // Keep saved IDs intact when offline. Only resolved products appear in the UI.
  const ready = isInitialized && !authLoading && loadedUserId === (user?.id ?? null)
  const products = ready ? wishlist.flatMap(id => inventory.get(id) ?? []) : []
  const loading = !ready || wishlist.some(id => !inventory.has(id))

  // Load the guest wishlist saved on this device for instant UI, before auth resolves.
  useEffect(() => {
    startTransition(() => {
      setWishlist(readGuestWishlist(localStorage))
      setIsInitialized(true)
    })
  }, [])

  // The device only keeps the guest's wishlist; an account's lives in Firestore.
  // (Runs before the sync effect, so on sign-out the account's list isn't saved as the guest's.)
  useEffect(() => {
    if (isInitialized && !authLoading && !user && syncedUserIdRef.current === null) {
      writeGuestWishlist(localStorage, wishlist)
    }
  }, [wishlist, isInitialized, authLoading, user])

  const userId = user?.id
  // On login, merge what the guest saved on this device into the account's
  // Firestore wishlist (once), then make Firestore the source of truth.
  // On logout, show the (empty) guest wishlist instead of the account's.
  useEffect(() => {
    if (!isInitialized) return

    if (!userId) {
      if (syncedUserIdRef.current !== null) {
        syncedUserIdRef.current = null
        startTransition(() => {
          setLoadedUserId(null)
          setWishlist(readGuestWishlist(localStorage))
        })
      }
      return
    }

    if (syncedUserIdRef.current === userId) return
    syncedUserIdRef.current = userId

    let cancelled = false

    WishlistService.getProductIds(userId)
      .then(async (remoteIds) => {
        if (cancelled) return

        const localIds = takeGuestWishlist(localStorage)
        const merged = Array.from(new Set([...remoteIds, ...localIds]))

        if (merged.length !== remoteIds.length) {
          await WishlistService.setProductIds(userId, merged)
        }

        if (!cancelled) {
          setWishlist(merged)
          setLoadedUserId(userId)
        }
      })
      .catch((error) => {
        if (!cancelled) {
          setWishlist([])
          setLoadedUserId(userId)
        }
        console.error('Error syncing wishlist with Firestore:', error)
      })

    return () => {
      cancelled = true
    }
  }, [userId, isInitialized])

  const writeRemote = useCallback(
    (next: string[]) => {
      if (user) {
        WishlistService.setProductIds(user.id, next).catch((error) => {
          console.error('Error saving wishlist to Firestore:', error)
        })
      }
    },
    [user]
  )

  const toggleWishlist = useCallback(
    (productId: string) => {
      setWishlist((prev) => {
        const next = prev.includes(productId)
          ? prev.filter((id) => id !== productId)
          : [...prev, productId]
        writeRemote(next)
        return next
      })
    },
    [writeRemote]
  )

  const removeFromWishlist = useCallback(
    (productId: string) => {
      setWishlist((prev) => {
        const next = prev.filter((id) => id !== productId)
        writeRemote(next)
        return next
      })
    },
    [writeRemote]
  )

  // Products are read through the server (works where Google is blocked); each
  // saved id is read once per visit. A product deleted from the catalog (404)
  // is dropped from the wishlist, so it isn't requested again on every visit;
  // one that fails to load for another reason (e.g. offline) stays saved but hidden.
  const requestedIds = useRef(new Set<string>())
  useEffect(() => {
    if (!ready) return
    for (const id of wishlist) {
      if (requestedIds.current.has(id)) continue
      requestedIds.current.add(id)
      CatalogApi.getProduct(id).then(
        (product) => {
          setInventory(previous => new Map(previous).set(id, product))
          if (product === null) removeFromWishlist(id)
        },
        (error) => {
          console.error('Error loading wishlist product:', error)
          setInventory(previous => new Map(previous).set(id, null))
        }
      )
    }
  }, [ready, wishlist, removeFromWishlist])

  const clearWishlist = useCallback(() => {
    setWishlist([])
    writeRemote([])
  }, [writeRemote])

  const isInWishlist = useCallback(
    (productId: string) => wishlist.includes(productId),
    [wishlist]
  )

  const getWishlistCount = useCallback(() => products.length, [products.length])

  return (
    <WishlistContext.Provider
      value={{
        wishlist: products.map(product => product.id),
        products,
        loading,
        toggleWishlist,
        removeFromWishlist,
        clearWishlist,
        isInWishlist,
        getWishlistCount,
      }}
    >
      {children}
    </WishlistContext.Provider>
  )
}

export function useWishlist() {
  const context = useContext(WishlistContext)
  if (context === undefined) {
    throw new Error('useWishlist must be used within a WishlistProvider')
  }
  return context
}
