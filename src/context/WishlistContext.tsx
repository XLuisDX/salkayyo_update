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
import { readGuestWishlist, takeGuestWishlist, writeGuestWishlist } from '@/lib/cart-storage'

interface WishlistContextType {
  wishlist: string[]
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
  const [isInitialized, setIsInitialized] = useState(false)
  // Tracks the userId we've already synced/merged with Firestore, so we only
  // merge once per login rather than on every re-render.
  const syncedUserIdRef = useRef<string | null>(null)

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

  // On login, merge what the guest saved on this device into the account's
  // Firestore wishlist (once), then make Firestore the source of truth.
  // On logout, show the (empty) guest wishlist instead of the account's.
  useEffect(() => {
    if (!isInitialized) return

    if (!user) {
      if (syncedUserIdRef.current !== null) {
        syncedUserIdRef.current = null
        startTransition(() => setWishlist(readGuestWishlist(localStorage)))
      }
      return
    }

    if (syncedUserIdRef.current === user.id) return
    syncedUserIdRef.current = user.id

    let cancelled = false

    WishlistService.getProductIds(user.id)
      .then(async (remoteIds) => {
        if (cancelled) return

        const localIds = takeGuestWishlist(localStorage)
        const merged = Array.from(new Set([...remoteIds, ...localIds]))

        if (merged.length !== remoteIds.length) {
          await WishlistService.setProductIds(user.id, merged)
        }

        if (!cancelled) {
          setWishlist(merged)
        }
      })
      .catch((error) => {
        console.error('Error syncing wishlist with Firestore:', error)
      })

    return () => {
      cancelled = true
    }
  }, [user, isInitialized])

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

  const clearWishlist = useCallback(() => {
    setWishlist([])
    writeRemote([])
  }, [writeRemote])

  const isInWishlist = useCallback(
    (productId: string) => wishlist.includes(productId),
    [wishlist]
  )

  const getWishlistCount = useCallback(() => wishlist.length, [wishlist])

  return (
    <WishlistContext.Provider
      value={{
        wishlist,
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
