# Reseñas de productos — plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Los clientes que recibieron un producto pueden puntuarlo y comentarlo; la tienda muestra estrellas y reseñas, y el admin puede ocultarlas o borrarlas.

**Architecture:** Toda escritura pasa por rutas API de Next.js que usan el Admin SDK (patrón de `src/app/api/orders`): verifican token y compra, y en una transacción guardan `reviews/{productId}_{uid}` y ajustan `ratingCount`/`ratingSum` en `products/{id}`. El cliente solo lee reseñas visibles con el SDK web; las reglas prohíben escribirlas.

**Tech Stack:** Next.js (App Router; leer `node_modules/next/dist/docs/` antes de tocar rutas), Firebase Admin SDK, Firestore web SDK, zod, next-intl, Tailwind + componentes `src/components/ui`, tests con `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-12-product-reviews-design.md`

## Global Constraints

- Solo puede reseñar quien tiene un pedido propio con `status == 'delivered'` que incluye el producto.
- Una reseña por cliente y producto; id del documento `` `${productId}_${uid}` ``.
- `rating`: entero 1–5, obligatorio. `comment`: opcional, se recorta (`trim`), máx. 1000 caracteres.
- Se publica al momento (`hidden: false`); solo cuentan en la media las reseñas no ocultas.
- Nombre mostrado: abreviado ("Ana Buyer" → "Ana B."), guardado en la reseña al escribir.
- Requiere sesión y correo verificado (reutilizar `verifiedBuyer` de `src/app/api/orders/_order.ts`).
- Textos en `src/messages/es.json` y `en.json`; los comentarios se muestran tal cual, nunca con `dangerouslySetInnerHTML`.
- Sin fotos, sin traducción, sin aprobación previa.

## Review Focus

1. **El autor edita una reseña que el admin ocultó** → sigue oculta y la media no cambia (test en Task 2).
2. **Ocultar dos veces o mostrar una ya visible** (doble clic, dos admins) → la media no se descuenta ni suma dos veces (Task 2).
3. **Doble envío de la primera reseña** → una sola reseña y `ratingCount` sube una vez (Task 2).
4. **Producto borrado del catálogo** → reseñar devuelve 404; el admin aún puede borrar la reseña sin error (Task 2).
5. **Comentario solo con espacios, >1000 caracteres o con HTML; rating 4.5 o 0** → espacios quedan en `''`, el resto se rechaza con 400; el HTML se guarda como texto (Task 1).

---

### Task 1: Tipos y utilidades compartidas

**Files:**
- Create: `src/lib/reviews.ts`
- Modify: `src/types/index.ts`, `src/services/products.service.ts` (`mapDocToProduct`)
- Test: `tests/reviews.test.mjs` (crear; añadirlo al script `test` de `package.json`)

**Interfaces:**
- Produces:
  - `interface Review { id: string; productId: string; userId: string; authorName: string; rating: number; comment: string; hidden: boolean; createdAt: Date; updatedAt?: Date }` en `src/types/index.ts`.
  - `Product` gana `ratingCount: number` y `ratingAverage: number` (0 si no hay reseñas); `mapDocToProduct` los calcula desde `ratingCount`/`ratingSum` del documento.
  - En `src/lib/reviews.ts`: `reviewInput` (zod: `productId` como `documentId` de `_order.ts`, `rating`, `comment` con default `''`), `type ReviewInput`, `reviewId(productId: string, uid: string): string`, `abbreviateName(name: unknown): string`, `ratingAverage(sum: number, count: number): number` (redondeo a 1 decimal), `REVIEW_COMMENT_MAX = 1000`.

- [ ] **Step 1: Escribir tests fallidos** en `tests/reviews.test.mjs` (cargar con el mismo `load()` que `tests/whatsapp-orders.test.mjs`):
  - `abbreviateName('Ana Buyer') === 'Ana B.'`, `abbreviateName('  ana   maría lópez ') === 'Ana L.'`, `abbreviateName('Cher') === 'Cher'`, `abbreviateName(undefined) === ''`.
  - `reviewInput.parse({ productId: 'p1', rating: 5, comment: '  hola  ' }).comment === 'hola'`; `comment: '   '` → `''`; sin `comment` → `''`.
  - `safeParse` falla con `rating: 0`, `6`, `4.5`, `'5'`; con `comment` de 1001 caracteres; con `productId: 'a/b'`.
  - `comment: '<b>hi</b>'` se acepta sin cambios.
  - `ratingAverage(13, 3) === 4.3`, `ratingAverage(0, 0) === 0`; `reviewId('p1', 'u1') === 'p1_u1'`.
- [ ] **Step 2:** `npm test` → falla (módulo no existe).
- [ ] **Step 3:** Implementar `src/lib/reviews.ts`, el tipo `Review`, los campos de `Product` y el mapeo. `documentId` se mueve a `src/lib/reviews.ts` o se exporta desde `_order.ts`; elegir uno y reutilizarlo.
- [ ] **Step 4:** `npm test` y `npx tsc --noEmit` → pasan.
- [ ] **Step 5:** Commit `Add review types and helpers`.

### Task 2: Lógica de servidor de reseñas

**Files:**
- Create: `src/lib/server/reviews.ts`
- Test: `tests/reviews.test.mjs`

**Interfaces:**
- Consumes: Task 1 (`reviewInput`, `reviewId`, `abbreviateName`, `Review`).
- Produces (todas usan `getAdminDb()` de `@/firebase/admin`):
  - `class ReviewError extends Error { status: number; code?: string }`
  - `canReview(uid: string, productId: string): Promise<boolean>` — consulta `orders` con `where('userId','==',uid).where('status','==','delivered')` y busca el producto en `items`.
  - `getOwnReview(uid: string, productId: string): Promise<Review | null>`
  - `upsertReview(uid: string, input: ReviewInput): Promise<Review>` — `ReviewError(403,'NOT_PURCHASED')` si no puede, `ReviewError(404)` si el producto no existe. En transacción: lee reseña y producto; si ya existía y no estaba oculta, resta su rating viejo; si queda visible, suma el nuevo. Conserva `hidden` y `createdAt` al editar. `authorName` = `abbreviateName(users/{uid}.name)`.
  - `deleteOwnReview(uid: string, productId: string): Promise<void>` — no-op si no existe.
  - `setReviewHidden(id: string, hidden: boolean): Promise<void>` — no hace nada si ya está en ese estado.
  - `deleteReview(id: string): Promise<void>` — resta si era visible; si el producto ya no existe, borra solo la reseña.
  - Los ajustes usan `ratingCount`/`ratingSum` leídos en la transacción (no `FieldValue.increment`), para que el fixture en memoria los cubra.

- [ ] **Step 1: Escribir tests fallidos.** Fixture en memoria basado en el de `tests/whatsapp-orders.test.mjs`, ampliado con `collection(name).where(field,'==',value)…get()` y `transaction.set/delete`. Datos: producto `item` ($10), usuario `buyer` con `name: 'Ana Buyer'`, pedido `delivered` de `buyer` con `item`. Tests:
  - `upsertReview` crea `reviews/item_buyer` con `authorName: 'Ana B.'`, `hidden: false`; el producto queda `ratingCount: 1, ratingSum: 4`.
  - Editar de 4 a 2 → `ratingCount: 1, ratingSum: 2`, `createdAt` sin cambios.
  - Rechazos `NOT_PURCHASED` (403): sin pedidos, pedido `shipped`, pedido `delivered` de otro usuario, pedido `delivered` sin ese producto.
  - Producto borrado → 404.
  - Dos `upsertReview` concurrentes iniciales → una reseña, `ratingCount: 1`.
  - `setReviewHidden(id, true)` dos veces → `ratingCount: 0, ratingSum: 0`; luego `false` dos veces → `1 / rating`.
  - El autor edita una reseña oculta → sigue `hidden: true`, agregados en 0.
  - `deleteOwnReview` y `deleteReview` restan solo si era visible; `deleteReview` con producto borrado no lanza error.
  - `canReview` es true/false en los casos anteriores; `getOwnReview` devuelve la reseña o `null`.
- [ ] **Step 2:** `npm test` → falla.
- [ ] **Step 3:** Implementar `src/lib/server/reviews.ts`.
- [ ] **Step 4:** `npm test` → pasa.
- [ ] **Step 5:** Commit `Add server-side review logic`.

### Task 3: Rutas API, reglas e índice

**Files:**
- Create: `src/app/api/reviews/route.ts` (`POST`, `DELETE ?productId=`), `src/app/api/reviews/eligibility/route.ts` (`GET ?productId=`), `src/app/api/admin/reviews/route.ts` (`PATCH {id, hidden}`, `DELETE ?id=`)
- Modify: `firestore.rules`, `firestore.indexes.json`, `tests/firebase-rules.test.mjs`

**Interfaces:**
- Consumes: Task 2; `verifiedBuyer`/`OrderError` de `_order.ts`; `verifiedAdmin` de `src/lib/server/admin-auth.ts`.
- Produces (JSON):
  - `POST /api/reviews` body `ReviewInput` → `201 { review }`.
  - `DELETE /api/reviews?productId=` → `200 { success: true }`.
  - `GET /api/reviews/eligibility?productId=` → `{ canReview: boolean, review: Review | null }`.
  - `PATCH /api/admin/reviews` body `{ id: string, hidden: boolean }` / `DELETE /api/admin/reviews?id=` → `{ success: true }`; 403 si no es admin.
  - Errores: `{ error, code? }` con el `status` de `OrderError`/`ReviewError`; 400 si zod falla; 502 inesperado (igual que `orderErrorResponse`).
- Reglas:
  ```
  match /reviews/{reviewId} {
    allow read: if resource.data.hidden == false || isAdmin();
    allow write: if false;
  }
  ```
- Índice: `reviews` con `productId ASC, hidden ASC, createdAt DESC`.

- [ ] **Step 1:** Añadir a `tests/firebase-rules.test.mjs` (crear la reseña con `adminDb`): el buyer lee una reseña visible; no lee una oculta (`permission-denied`); no puede `setDoc` en `reviews`; el admin lee la oculta; una consulta `where('productId','==',x), where('hidden','==',false)` del buyer funciona.
- [ ] **Step 2:** Ejecutar con emuladores: `npx firebase emulators:exec --only auth,firestore,storage --project demo-salkayyo "npm run test:rules"` → falla.
- [ ] **Step 3:** Escribir reglas, índice y las tres rutas.
- [ ] **Step 4:** Repetir el Step 2 → pasa; `npx tsc --noEmit` pasa.
- [ ] **Step 5:** Commit `Add review API routes and Firestore rules`.

### Task 4: Servicio de cliente

**Files:**
- Create: `src/services/reviews.service.ts`

**Interfaces:**
- Consumes: Task 3.
- Produces `ReviewsService`:
  - `getForProduct(productId: string, cursor?: QueryDocumentSnapshot | null): Promise<{ items: Review[]; nextCursor: QueryDocumentSnapshot | null; hasMore: boolean }>` — 10 por página, más recientes primero, `hidden == false`.
  - `getAllForAdmin(cursor?): Promise<mismo shape>` — 50 por página, todas.
  - `getEligibility(productId): Promise<{ canReview: boolean; review: Review | null }>`, `save(input: ReviewInput): Promise<Review>`, `remove(productId): Promise<void>`, `setHidden(id, hidden): Promise<void>`, `adminDelete(id): Promise<void>` — `fetch` con `Authorization: Bearer ${await auth.currentUser.getIdToken()}` como en `CheckoutForm.tsx`; lanzan `Error` con el `code` del servidor si no es `ok`.

- [ ] **Step 1:** Implementar (sin test unitario: es un envoltorio fino; se valida en Tasks 5–7).
- [ ] **Step 2:** `npx tsc --noEmit` y `npx eslint src/services/reviews.service.ts` → pasan.
- [ ] **Step 3:** Commit `Add reviews client service`.

### Task 5: Reseñas en la ficha y en las tarjetas

**Files:**
- Create: `src/components/reviews/StarRating.tsx` (`{ value: number; size?: 'sm' | 'md'; onChange?: (v: number) => void }`: solo lectura con medias estrellas visuales, o selector accesible con radios si hay `onChange`), `src/components/reviews/ReviewSummary.tsx` (media, total y barras 5→1 a partir de la lista cargada y de `product.ratingCount/ratingAverage`), `src/components/reviews/ReviewList.tsx` (paginación "Ver más"), `src/components/reviews/ReviewForm.tsx` (diálogo: `{ productId: string; open: boolean; onOpenChange; onSaved?: (r: Review | null) => void }`; carga `getEligibility` al abrir, precarga la reseña existente, permite borrarla, contador x/1000)
- Modify: `src/app/[locale]/products/[id]/page.tsx`, `src/components/products/ProductCard.tsx`, `src/messages/es.json`, `src/messages/en.json`

Comportamiento:
- Junto al precio: `StarRating` + "4,3 (12 reseñas)" si `ratingCount > 0`.
- Pestaña Reseñas: `ReviewSummary` + `ReviewList`; cada reseña con nombre (o "Cliente" si está vacío), estrellas, fecha con `formatDate`, comentario y "Compra verificada". Sin reseñas: el texto actual `noReviewsYet`.
- Botón "Escribir reseña" / "Editar tu reseña" solo si hay usuario y `canReview`. Tras guardar o borrar: recargar la lista y el producto.
- `ProductCard`: estrellas pequeñas y `(n)` bajo el título si `ratingCount > 0`; sin reseñas no se muestra nada.

- [ ] **Step 1:** Implementar componentes, integración y textos.
- [ ] **Step 2:** `npx tsc --noEmit`, `npm run lint`, `npm test` → pasan.
- [ ] **Step 3:** Probar en el navegador con un usuario que tenga un pedido entregado: crear, editar y borrar una reseña; con un usuario sin compras el botón no aparece.
- [ ] **Step 4:** Commit `Show and write product reviews on the product page`.

### Task 6: "Valorar" desde Mis pedidos

**Files:**
- Modify: `src/app/[locale]/orders/[id]/page.tsx`, mensajes

Comportamiento:
- Si `order.status === 'delivered'`, cada producto muestra un botón "Valorar" que abre `ReviewForm` con su `productId`.
- Con `?review=true` (enlace del correo de entrega): desplazarse a la tarjeta de productos y resaltarla brevemente.

- [ ] **Step 1:** Implementar.
- [ ] **Step 2:** `npx tsc --noEmit`, `npm run lint` → pasan; probar en el navegador `/orders/{id}?review=true` con un pedido entregado y con uno pendiente (sin botones).
- [ ] **Step 3:** Commit `Let customers review products from delivered orders`.

### Task 7: Admin → Reseñas

**Files:**
- Create: `src/app/[locale]/admin/reviews/page.tsx`
- Modify: `src/components/admin/AdminSidebar.tsx` (entrada `/admin/reviews`, `labelKey: 'reviews'`, icono `Star`), mensajes (`admin.reviews` y textos de la página)

Comportamiento:
- Lista paginada (`getAllForAdmin`): producto (título con enlace a la ficha; los títulos se resuelven con `ProductsService.getById` por id único), autor, estrellas, comentario, fecha y una etiqueta "Oculta" si aplica.
- Acciones: Ocultar/Mostrar (`setHidden`) y Borrar (con confirmación, mismo `AlertDialog` que productos). Actualizar la fila en memoria tras cada acción.

- [ ] **Step 1:** Implementar.
- [ ] **Step 2:** `npx tsc --noEmit`, `npm run lint` → pasan; en el navegador ocultar una reseña y comprobar que desaparece de la ficha y la media cambia; mostrarla de nuevo; borrarla.
- [ ] **Step 3:** Commit `Add admin reviews moderation page`.

### Task 8: Verificación final y despliegue

- [ ] **Step 1:** `npm test`, `npx tsc --noEmit`, `npm run lint`, `npm run build` → todo pasa.
- [ ] **Step 2:** Reglas con emuladores (comando de Task 3) → pasan.
- [ ] **Step 3:** Antes de publicar, desplegar reglas e índice: `npx firebase deploy --only firestore:rules,firestore:indexes` (pedir confirmación al usuario; el índice tarda unos minutos en construirse).
- [ ] **Step 4:** Commit final si quedó algo.
