# Reseñas de productos — diseño

Fecha: 2026-12-12 · Estado: aprobado por el dueño del producto

## Para qué

Dar confianza a quien está decidiendo si compra: ver estrellas y opiniones de
clientes que de verdad compraron y recibieron el producto.

## Objetivos

- Los clientes que recibieron un producto pueden puntuarlo (1–5) y comentarlo.
- La media y el número de reseñas se ven en la ficha y en las tarjetas del catálogo.
- El admin puede ocultar o borrar reseñas que no proceden.

## No-objetivos (por ahora)

- Fotos en las reseñas.
- Traducir reseñas (se muestran en el idioma en que se escribieron).
- Respuestas del admin, votos de "útil", aprobación previa.

## Anti-objetivos

- Que alguien que no compró pueda reseñar (reseñas falsas o de la competencia).
- Que el catálogo tenga que leer todas las reseñas para pintar las estrellas.

## Decisiones tomadas

- **Quién reseña:** solo quien tiene un pedido propio en estado `delivered` que
  contiene ese producto. Decisión del dueño.
- **Moderación:** se publica al momento; el admin oculta o borra después.
- **Una reseña por cliente y producto**, editable y borrable por su autor.
- **Puntuación obligatoria** (1–5 enteros); **comentario** opcional, máx. 1000 caracteres.
- **Nombre mostrado:** abreviado ("Ana B."), tomado de `users/{uid}.name` al
  escribir y guardado en la reseña (los documentos de usuario no son públicos).

## Enfoque

Considerados:

1. **Escritura por API del servidor (elegido).** Igual que los pedidos
   (`src/app/api/orders`): una ruta verifica el token, comprueba la compra con el
   Admin SDK y, en una transacción, guarda la reseña y actualiza
   `ratingCount`/`ratingSum` del producto. Las reglas de Firestore prohíben escribir
   reseñas desde el cliente. La comprobación de compra queda en un solo sitio y es
   fácil de probar con el mismo arnés en memoria que `tests/whatsapp-orders.test.mjs`.
2. **Escritura directa desde el cliente con reglas de Firestore.** Las reglas no
   pueden buscar "¿hay un pedido entregado de este usuario con este producto?"
   (no hay consultas en reglas), así que habría que mantener una colección
   auxiliar de "compras" — más piezas y más fácil de romper.
3. **Cloud Function `onWrite` que recalcula la media.** Añade un despliegue de
   Functions y deja la media desfasada unos segundos; innecesario si la API ya
   escribe en transacción.

## Datos

- `reviews/{productId}_{uid}` (el id garantiza una por cliente y producto):
  `productId, userId, authorName, rating, comment, hidden, createdAt, updatedAt`.
- En `products/{id}`: `ratingCount`, `ratingSum` (la media se calcula al leer).
  Solo cuentan las reseñas no ocultas; ocultar/mostrar/borrar ajusta ambos campos.
- Reglas: `reviews` lectura pública solo si `hidden == false` (el admin lee todas);
  ninguna escritura desde el cliente. `products` sigue igual (los campos de
  rating los escribe el servidor).

## Superficies

- **Ficha de producto:** estrellas + "4,3 (12 reseñas)" junto al precio; la
  pestaña Reseñas muestra media, barras 5→1 y la lista (nombre, estrellas,
  fecha, comentario, "Compra verificada"). Botón "Escribir reseña" / "Editar tu
  reseña" solo si el usuario puede reseñar.
- **Tarjetas del catálogo:** estrellas y número de reseñas si hay alguna.
- **Mis pedidos → detalle:** en pedidos entregados, "Valorar" junto a cada
  producto. El enlace del correo de entrega (`/orders/{id}?review=true`) lleva ahí
  con esa sección resaltada.
- **Admin → Reseñas** (nueva entrada en `AdminSidebar`): lista con producto,
  autor, estrellas, comentario, fecha; acciones ocultar/mostrar y borrar.

## API

- `POST /api/reviews` — crea o actualiza la reseña del usuario (`productId, rating, comment`).
- `DELETE /api/reviews?productId=` — el autor borra la suya.
- `GET /api/reviews/eligibility?productId=` — ¿puede reseñar? y su reseña actual.
- `PATCH`/`DELETE /api/admin/reviews` — ocultar/mostrar/borrar (solo admin,
  mismo patrón que `src/app/api/admin/home-content`).
- Requiere token y correo verificado, como los pedidos.

## Queda a criterio del implementador

- Paginación de la lista de reseñas (p. ej. 10 y "ver más").
- Orden de la lista (por defecto, más recientes primero).
- Textos en `es.json`/`en.json` y el estilo exacto de las estrellas.
