# Carrito y favoritos por cuenta — plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Separar carrito y favoritos por cuenta en el mismo dispositivo.
**Spec:** `docs/superpowers/specs/2026-12-12-per-account-cart-design.md`

### Task 1: Lógica de almacenamiento (pura, con pruebas)
**Files:** Create `src/lib/cart-storage.ts`, `tests/cart-storage.test.mjs` (añadir a `npm test`).
- `cartStorageKey(ownerId: string | null): string`
- `mergeCartItems(account: CartItem[], guest: CartItem[]): CartItem[]` — suma cantidades por producto, tope `MAX_ORDER_QUANTITY`.
- `loadCartForOwner(storage: KeyValueStorage, ownerId: string | null): CartItem[]` — migra/descarta la clave antigua, fusiona visitante al iniciar sesión y vacía la de visitante.
- `saveCartForOwner(storage, ownerId, items)`.
- `takeGuestWishlist(storage): string[]` (lee y borra la lista de visitante; descarta la clave antigua), `readGuestWishlist`, `writeGuestWishlist`.
- [ ] Pruebas: A añade → cierra sesión → visitante vacío → B entra → carrito vacío; A vuelve → recupera su carrito; visitante añade → inicia sesión → se suma al de la cuenta y el de visitante queda vacío; cantidades sumadas con tope; clave antigua con sesión → pasa a la cuenta; sin sesión → se descarta; JSON corrupto → vacío; favoritos de visitante se fusionan una vez y la clave antigua se descarta.

### Task 2: Conectar CartContext y WishlistContext
**Files:** Modify `src/context/CartContext.tsx` (espera a que la sesión esté resuelta; carga/guarda por dueño; no escribe el carrito de un dueño bajo la clave de otro), `src/context/WishlistContext.tsx` (refleja en el dispositivo solo sin sesión; vacía al cerrar sesión; fusiona solo los de visitante al entrar).
- [ ] `tsc`, lint, `npm test`, build; prueba en el navegador A → salir → B.
