# Variables de entorno para deploy en Vercel

Este archivo lista las variables que hay en `.env.local` y que deben configurarse en
**Vercel → Project Settings → Environment Variables** antes de hacer el deploy.

> ⚠️ `deploy.md` SÍ se sube a git (a diferencia de `.env.local`, que está en `.gitignore`).
> Por eso aquí **no se incluyen los valores secretos reales**, solo el nombre de la
> variable y de dónde sacar el valor. Copia los valores reales desde tu `.env.local`
> local directamente al dashboard de Vercel (o usa `vercel env add`), nunca los pegues
> en este archivo ni los commitees.

## Firebase (cliente — públicas, van en el bundle del browser)

- `NEXT_PUBLIC_FIREBASE_API_KEY`
- `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`
- `NEXT_PUBLIC_FIREBASE_PROJECT_ID`
- `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`
- `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`
- `NEXT_PUBLIC_FIREBASE_APP_ID`
- `NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID`

Valores: Firebase Console → Project Settings → General → "Your apps" (Web app).

## Firebase Admin (servidor — secretas)

- `FIREBASE_PROJECT_ID`
- `FIREBASE_CLIENT_EMAIL`
- `FIREBASE_PRIVATE_KEY` — pega el valor completo **entre comillas dobles**, con los
  `\n` literales tal como aparece en `.env.local` (Vercel soporta multilínea, pero si
  pegas el JSON del service account revisa que los saltos de línea queden como `\n`).

Valores: Firebase Console → Project Settings → Service Accounts → "Generate new private key".

## Pedidos por WhatsApp (sin pasarela de pago)

La tienda no cobra online. Al pulsar «Enviar pedido por WhatsApp» en el checkout,
`POST /api/orders` crea el pedido con estado `pending` y `paymentMethod: 'whatsapp'`
y reserva el stock en la misma transacción. Después se abre WhatsApp con el
destinatario, el resumen y el enlace al pedido, dirigido al número de ventas
definido en `src/lib/whatsapp.ts` (`WHATSAPP_ORDER_NUMBER`).

El pago se acuerda por WhatsApp. Desde el panel de admin, el pedido pendiente se
marca como **Pagado** (se envía el correo de confirmación) o **Cancelado** (la
Function `onOrderCancelled` devuelve el stock reservado y avisa al cliente). Los
pedidos pendientes no se cancelan solos.

Firebase Functions envía la confirmación, el aviso de envío, el de entrega y el de
cancelación. Configura `RESEND_API_KEY` y `APP_URL` también en el entorno de
Functions, además de Vercel.

Despliega las reglas de Firestore y las Functions junto con la app:
`firebase deploy --only firestore:rules,functions`. Si el CLI pregunta si borrar
`cleanupPendingOrders`, responde que sí (ya no existe).

Las reglas de Storage usan `firestore.get()`: el primer
`firebase deploy --only storage` debe lanzarse desde una terminal interactiva para
aceptar el rol `roles/firebaserules.firestoreServiceAgent`; si no, las subidas de
imágenes del admin devuelven 403.

Ejecuta `npm test` para probar la creación de pedidos y los correos con datos simulados.
Para verificar las reglas de Firebase en un proyecto aislado, ejecuta
`firebase emulators:exec --project demo-salkayyo --only auth,firestore,storage "npm run test:rules"`.

## Catálogo leído desde el servidor

La tienda no lee productos, categorías ni reseñas desde el navegador. Los lee el
servidor con Firebase Admin (`src/lib/server/catalog.ts`) y el navegador los pide a
`/api/catalog/*`. Así funciona donde Google está bloqueado (p. ej. Cuba). Por eso las
variables de **Firebase Admin** son imprescindibles: sin ellas la tienda no muestra
productos.

El servidor guarda el catálogo en caché. Al guardar o borrar un producto o una
categoría en el admin, la caché se invalida al momento (`POST /api/admin/catalog/revalidate`),
igual que al crear un pedido o una reseña. Los cambios hechos fuera de la web (consola
de Firebase, la Function que devuelve stock al cancelar) aparecen en un máximo de
5 minutos.

## Compra sin cuenta

Quien no ha iniciado sesión puede comprar igualmente: escribe el destinatario en el
checkout y el pedido se crea con `POST /api/orders/guest`, sin pasar por Google (sirve
para Cuba, donde el login de Firebase no funciona). Esos pedidos llevan `guest: true` y
no tienen `userId`: solo los ve el admin (con la etiqueta «Sin cuenta») y no envían
correos al cliente.

> ⚠️ Despliega las Functions **antes o a la vez** que la web
> (`firebase deploy --only functions`). Sin esa versión, cambiar el estado de un pedido
> sin cuenta (pagado, enviado, entregado, cancelado) hace fallar `onOrderPaid`,
> `onOrderShipped`, etc., y la Function se reintenta sin parar.

Cada IP puede crear 20 pedidos sin cuenta por hora (`rateLimits` en Firestore, solo
servidor). Es un límite alto a propósito: en Cuba muchos usuarios comparten la misma IP.

Siguen pasando por Google desde el navegador: el login y todo lo de una cuenta
(destinatarios guardados, historial de pedidos, lista de deseos de la cuenta,
escribir reseñas).

## Resend (envío de emails)

- `RESEND_API_KEY`

Valor: Resend Dashboard → API Keys.

## Configuración de la app

- `NEXT_PUBLIC_APP_URL` — en producción debe ser la URL real, p. ej.
  `https://tu-dominio.vercel.app` (NO `http://localhost:3000`).
- `NEXT_PUBLIC_APP_NAME` — `Tienda Salkayyo` (no es secreto).

## Admin

- `ADMIN_EMAIL` — email real del admin (actualmente está en placeholder `admin@example.com`).

---

## Pasos para configurar en Vercel

1. `vercel link` (si el proyecto no está vinculado aún).
2. Por cada variable: `vercel env add NOMBRE_VARIABLE production` (repetir para
   `preview`/`development` si aplica), o agregarlas manualmente en
   Project Settings → Environment Variables.
3. Verificar que `NEXT_PUBLIC_APP_URL` apunte al dominio final antes del deploy.
4. Redeploy después de agregar/cambiar variables (`vercel --prod` o trigger desde el
   dashboard), ya que los env vars no se aplican a deploys ya existentes.
