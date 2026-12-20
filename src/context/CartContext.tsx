'use client'

import { useLocale } from 'next-intl'
import { catalogText } from '@/lib/catalog'

import {
  createContext,
  useContext,
  useMemo,
  useEffect,
  useLayoutEffect,
  useState,
  ReactNode,
  useCallback,
  useRef,
  startTransition,
} from 'react'
import { Product, CartItem, Cart } from '@/types'
import { purchasableStock } from '@/lib/utils'
import { cartLineKey, isPurchasableChoice } from '@/lib/variants'
import { ProductsService } from '@/services/products.service'
import { loadCartForOwner, saveCartForOwner } from '@/lib/cart-storage'
import { useAuth } from './AuthContext'

const lineKey = (item: CartItem) => cartLineKey(item.product.id, item.variantId)

interface CartContextType {
  cart: Cart
  /** `variantId` is the chosen option; required for products with options. */
  addToCart: (product: Product, quantity?: number, variantId?: string) => void
  /** Lines are identified by cartLineKey(productId, variantId). */
  removeFromCart: (lineKey: string) => void
  updateQuantity: (lineKey: string, quantity: number) => void
  clearCart: () => void
  getItemCount: () => number
  /** True if any option of this product is in the cart. */
  isInCart: (productId: string) => boolean
  /** True once the signed-in account's (or the guest's) saved cart has been restored. */
  isReady: boolean
  /**
   * Re-reads every cart product from the catalog: refreshes price/title/stock,
   * drops unavailable products (and options that were removed or switched off)
   * and caps quantities at the available stock.
   * Resolves to true if anything in the cart changed.
   */
  syncWithCatalog: () => Promise<boolean>
}

const initialCart: Cart = {
  items: [],
  subtotal: 0,
  total: 0,
}

const CartContext = createContext<CartContextType | undefined>(undefined)

function calculateCartTotals(items: CartItem[]): Cart {
  const subtotal = items.reduce(
    (cents, item) => cents + Math.round(item.product.price * 100) * item.quantity,
    0
  ) / 100
  // No tax; delivery depends on the recipient and is added at checkout.
  return { items, subtotal, total: subtotal }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState<Cart>(initialCart)
  const locale = useLocale()
  const localizedCart = useMemo(() => ({
    ...cart,
    items: cart.items.map(item => {
      const text = catalogText(item.product, locale)
      return { ...item, product: { ...item.product, title: text.name, description: text.description } }
    }),
  }), [cart, locale])
  const { user, loading: authLoading } = useAuth()
  // Whose cart this device should show: undefined until the session is known,
  // null when signed out. Each account (and the guest) has its own saved cart.
  const owner = authLoading ? undefined : (user?.id ?? null)
  // Whose cart is currently in `cart`, so we never save one account's cart under another's key.
  const [loadedOwner, setLoadedOwner] = useState<string | null | undefined>(undefined)
  const isReady = loadedOwner !== undefined && loadedOwner === owner
  const cartRef = useRef(cart)
  // A layout effect, not a plain one: consumers' effects run before this
  // provider's, so when the saved cart loads (isReady turns true) a page that
  // calls syncWithCatalog() right away would otherwise still see the empty
  // initial cart and skip the price/stock re-check. Layout effects all run
  // before any plain effect of the same render.
  useLayoutEffect(() => {
    cartRef.current = cart
  }, [cart])

  // Load the cart of whoever is signed in (signing in also takes over the guest cart).
  useEffect(() => {
    if (owner === undefined) return
    const items = loadCartForOwner(localStorage, owner)
    startTransition(() => {
      setCart(calculateCartTotals(items))
      setLoadedOwner(owner)
    })
  }, [owner])

  useEffect(() => {
    if (isReady && owner !== undefined) saveCartForOwner(localStorage, owner, cart.items)
  }, [cart, isReady, owner])

  const addToCart = useCallback(
    (product: Product, quantity: number = 1, variantId?: string) => {
      if (!isPurchasableChoice(product, variantId)) return
      const key = cartLineKey(product.id, variantId)
      setCart((prevCart) => {
        const existingItemIndex = prevCart.items.findIndex((item) => lineKey(item) === key)

        let newItems: CartItem[]

        if (existingItemIndex >= 0) {
          newItems = prevCart.items.map((item, index) =>
            index === existingItemIndex
              ? { ...item, quantity: item.quantity + quantity }
              : item
          )
        } else {
          newItems = [...prevCart.items, variantId ? { product, quantity, variantId } : { product, quantity }]
        }

        return calculateCartTotals(newItems)
      })
    },
    []
  )

  const removeFromCart = useCallback(
    (key: string) => {
      setCart((prevCart) => {
        const newItems = prevCart.items.filter((item) => lineKey(item) !== key)
        return calculateCartTotals(newItems)
      })
    },
    []
  )

  const updateQuantity = useCallback(
    (key: string, quantity: number) => {
      if (quantity <= 0) {
        removeFromCart(key)
        return
      }

      setCart((prevCart) => {
        const newItems = prevCart.items.map((item) =>
          lineKey(item) === key ? { ...item, quantity } : item
        )
        return calculateCartTotals(newItems)
      })
    },
    [removeFromCart]
  )

  const clearCart = useCallback(() => {
    setCart(initialCart)
  }, [])

  const syncWithCatalog = useCallback(async () => {
    const ids = [...new Set(cartRef.current.items.map((item) => item.product.id))]
    if (ids.length === 0) return false
    const fresh = new Map<string, Product | null>()
    await Promise.all(ids.map(async (id) => {
      fresh.set(id, await ProductsService.getById(id))
    }))

    const reconcile = (current: CartItem[]) => {
      let changed = false
      const items: CartItem[] = []
      for (const item of current) {
        if (!fresh.has(item.product.id)) {
          items.push(item) // added while we were fetching
          continue
        }
        const product = fresh.get(item.product.id)
        const available = product ? purchasableStock(product) : 0
        if (!product || product.isActive === false || available <= 0 ||
            !isPurchasableChoice(product, item.variantId)) {
          changed = true
          continue
        }
        const quantity = Math.min(item.quantity, available)
        if (quantity !== item.quantity || product.price !== item.product.price) changed = true
        items.push({ ...item, product, quantity })
      }
      return { items, changed }
    }

    // State updaters may run later, so compute the answer from the latest cart
    // and apply the same reconciliation inside the updater.
    const { changed } = reconcile(cartRef.current.items)
    setCart((prevCart) => calculateCartTotals(reconcile(prevCart.items).items))
    return changed
  }, [])

  const getItemCount = useCallback(() => {
    return cart.items.reduce((sum, item) => sum + item.quantity, 0)
  }, [cart.items])

  const isInCart = useCallback(
    (productId: string) => {
      return cart.items.some((item) => item.product.id === productId)
    },
    [cart.items]
  )

  return (
    <CartContext.Provider
      value={{
        cart: localizedCart,
        addToCart,
        removeFromCart,
        updateQuantity,
        clearCart,
        getItemCount,
        isInCart,
        isReady,
        syncWithCatalog,
      }}
    >
      {children}
    </CartContext.Provider>
  )
}

export function useCart() {
  const context = useContext(CartContext)
  if (context === undefined) {
    throw new Error('useCart must be used within a CartProvider')
  }
  return context
}
