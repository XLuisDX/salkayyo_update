# Domicilio por municipio — plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Quitar el impuesto y cobrar un domicilio que depende del municipio (provincia de Cienfuegos) del destinatario, con precios editables por el admin.

**Architecture:** Los municipios son una lista fija en `src/lib/delivery.ts` (sin zod). Los precios viven en `settings/delivery` (lectura pública, escritura por `PUT /api/admin/delivery`). El destinatario guarda `municipality`. `createPendingOrder` lee los precios, calcula el domicilio y verifica el total esperado; el pedido guarda `tax: 0`, `deliveryFee`, `deliveryMunicipality`.

**Tech Stack:** Next.js 16 (leer `node_modules/next/dist/docs/` antes de tocar rutas), Firebase Admin/web SDK, zod (solo en `src/lib/validation.ts` y formularios), next-intl, `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-12-delivery-fees-design.md`

## Global Constraints

- Municipios (id → nombre): `cienfuegos` Cienfuegos, `abreus` Abreus, `aguada` Aguada de Pasajeros, `cruces` Cruces, `cumanayagua` Cumanayagua, `lajas` Lajas, `palmira` Palmira, `rodas` Rodas.
- Precios en USD, guardados como centavos enteros (`priceCents`, 0–100000).
- Domicilio una vez por pedido. Total = subtotal + domicilio. Pedidos nuevos guardan `tax: 0`.
- Pedidos antiguos: se muestra su `tax` si es > 0; la fila de domicilio solo si el pedido tiene `deliveryFee`.
- Destinatarios nuevos: `state: 'Cienfuegos'`, `country: 'Cuba'`, `zipCode: ''`, `city` = nombre del municipio, `municipality` = id.
- `src/lib/utils.ts` y `src/lib/delivery.ts` no importan zod (prueba existente en `tests/reviews.test.mjs`).
- Textos en `es.json` y `en.json`.

## Review Focus

1. **Destinatario antiguo sin `municipality`** → el checkout no deja pedir y ofrece editarlo; el servidor responde 400 `MUNICIPALITY_REQUIRED` (Task 2).
2. **El admin cambia un precio mientras el cliente está en el checkout** → el servidor rechaza con `CART_CHANGED` y el checkout recarga precios y avisa (Tasks 2 y 5).
3. **Municipio desactivado o sin precio, o `settings/delivery` inexistente** → no se puede pedir (409 `DELIVERY_UNAVAILABLE`), y el checkout lo explica (Tasks 1, 2, 5).
4. **Precio 0 configurado** → domicilio gratis válido, distinto de "sin precio" (Task 1).
5. **Pedidos antiguos con impuesto** se siguen mostrando con su impuesto y total original en la web, el WhatsApp y los correos (Task 6).

---

### Task 1: Módulo de domicilio

**Files:** Create `src/lib/delivery.ts`; Modify `src/lib/validation.ts`; Test `tests/delivery.test.mjs` (añadir al script `test`).

**Interfaces — Produces:**
- `MUNICIPALITIES: ReadonlyArray<{ id: MunicipalityId; name: string }>`, `type MunicipalityId`, `municipalityName(id: unknown): string | null`.
- `type DeliverySettings = Record<MunicipalityId, { enabled: boolean; priceCents: number | null }>`.
- `parseDeliverySettings(raw: unknown): DeliverySettings` — tolera documento ausente o campos inválidos (→ `{ enabled: false, priceCents: null }`).
- `deliveryFeeCents(settings: DeliverySettings, municipality: unknown): number | null` — null si el id no existe, está desactivado o no tiene precio.
- En `validation.ts`: `deliverySettingsInput` (zod) para el PUT del admin: objeto con exactamente los 8 ids, `enabled: boolean`, `priceCents: int 0–100000 | null`; un municipio activo exige precio.

- [ ] Tests: lista de 8 ids/nombres; `municipalityName('aguada') === 'Aguada de Pasajeros'`, `municipalityName('x') === null`; `parseDeliverySettings(undefined)` todo desactivado; campos basura → desactivado; `deliveryFeeCents` con activo+500 → 500, activo+0 → 0, desactivado → null, sin precio → null, id desconocido → null; `deliverySettingsInput` rechaza id extra, precio negativo, decimal, activo sin precio; `delivery.ts` carga sin zod.
- [ ] Ver fallar; implementar; ver pasar; `tsc`; commit `Add delivery fee settings module`.

### Task 2: Pedidos sin impuesto y con domicilio (servidor)

**Files:** Modify `src/app/api/orders/_order.ts`, `src/types/index.ts` (`Order.deliveryFee?: number`, `Order.deliveryMunicipality?: string`, `Recipient.municipality?: string`, `RecipientCreateData.municipality?: string`), `src/lib/utils.ts` (quitar `calculateTax`/`calculateTotal` si quedan sin uso); Test `tests/whatsapp-orders.test.mjs`.

**Interfaces:** Consumes Task 1. `CreatedOrder` gana `deliveryFee: number`, `deliveryMunicipality: string`; `tax` queda (siempre 0) por compatibilidad.

Reglas: lee `settings/delivery` dentro de la transacción; sin `recipient.municipality` válido → `OrderError(…, 400, 'MUNICIPALITY_REQUIRED')`; `deliveryFeeCents` null → `OrderError(…, 409, 'DELIVERY_UNAVAILABLE')`; `totalCents = subtotalCents + feeCents`; distinto de `expectedTotalCents` → `CART_CHANGED`. El pedido guarda `tax: 0, deliveryFee, deliveryMunicipality` (nombre).

- [ ] Actualizar tests: fixture con destinatario `municipality: 'palmira'` y `settings/delivery` con palmira activo a 500; total esperado sin impuesto (2 × $10 + $5 = 2500); casos nuevos: sin municipio → 400 `MUNICIPALITY_REQUIRED`; municipio desactivado / sin documento → 409 `DELIVERY_UNAVAILABLE`; precio cambiado → `CART_CHANGED`; precio 0 → total = subtotal.
- [ ] Ver fallar; implementar; ver pasar; commit `Charge delivery by municipality instead of tax on orders`.

### Task 3: Admin → Domicilio y lectura pública de precios

**Files:** Create `src/app/api/admin/delivery/route.ts` (`GET`, `PUT`, `verifiedAdmin`), `src/services/delivery.service.ts` (`DeliveryService.getSettings(): Promise<DeliverySettings>` con el SDK web; `DeliveryService.save(settings)` vía la API), `src/app/[locale]/admin/delivery/page.tsx`; Modify `src/components/admin/AdminSidebar.tsx` (`/admin/delivery`, `labelKey: 'delivery'`, icono `Truck`), `firestore.rules`, `tests/firebase-rules.test.mjs`, mensajes.

- Reglas: `match /settings/delivery { allow read: if true; allow write: if false; }` (el resto de `settings` sigue cerrado).
- Página: tabla de 8 municipios con interruptor "Entregamos aquí" y precio en USD (input numérico, 2 decimales → centavos); guardar con validación (activo exige precio).
- [ ] Rules test: visitante lee `settings/delivery`, no lee `settings/homeContent`, nadie escribe `settings/delivery` desde el cliente. Validar reglas con el validador de Firebase (sin Java no corre el emulador).
- [ ] Implementar; `tsc`, lint; commit `Let admins set delivery prices per municipality`.

### Task 4: Destinatarios con municipio

**Files:** Modify `src/components/forms/RecipientForm.tsx`, `src/services/recipients.service.ts` (guardar/leer `municipality`), `src/components/checkout/RecipientSelector.tsx`, `src/app/[locale]/recipients/page.tsx`, mensajes.

- Formulario: nombre, teléfono, dirección ("Calle, número, entre calles"), municipio (Select con `MUNICIPALITIES`, obligatorio), referencia, predeterminado. Al guardar fija `city`, `state`, `country`, `zipCode` según Global Constraints.
- Al editar un destinatario antiguo: municipio vacío hasta que lo elija.
- Listas: mostrar "Municipio, Cienfuegos"; si falta municipio, aviso "Falta el municipio" con enlace a editar.
- [ ] Implementar; `tsc`, lint; commit `Ask for the recipient's municipality`.

### Task 5: Carrito y checkout

**Files:** Modify `src/context/CartContext.tsx` (sin impuesto: `tax: 0`, `total = subtotal`), `src/components/cart/CartSummary.tsx` (quitar impuesto; "Domicilio: según el municipio del destinatario"), `src/components/checkout/CheckoutForm.tsx`, mensajes.

- Checkout carga `DeliveryService.getSettings()`; con el destinatario elegido muestra "Domicilio (Municipio)" y el total; envía `expectedTotalCents = subtotal + domicilio`.
- Bloquea el botón y explica si: falta municipio (enlace a editar), municipio sin entrega, o precios aún cargando.
- Errores del servidor: `CART_CHANGED` → recargar catálogo y precios de domicilio y avisar; `DELIVERY_UNAVAILABLE`/`MUNICIPALITY_REQUIRED` → mensaje específico.
- [ ] Implementar; `tsc`, lint, tests; commit `Show delivery instead of tax in cart and checkout`.

### Task 6: Mostrar domicilio en pedido, WhatsApp y correos

**Files:** Modify `src/lib/whatsapp.ts` (+ `tests/whatsapp-orders.test.mjs`), `src/app/[locale]/orders/[id]/page.tsx`, `src/app/[locale]/admin/orders/page.tsx`, `src/services/orders.service.ts` (mapear `deliveryFee`, `deliveryMunicipality`), `src/emails/templates/OrderConfirmationEmail.tsx`, `src/emails/templates/NewOrderAdminEmail.tsx`, `src/services/email.service.ts`, `functions/src/email-templates.ts`, `functions/src/index.ts` (+ `tests/order-emails.test.mjs`), mensajes (`whatsapp.delivery`, `orders.delivery`).

- Regla única: fila "Impuestos" solo si `tax > 0`; fila "Domicilio (Municipio)" solo si `deliveryFee` es número.
- [ ] Tests: mensaje de WhatsApp de un pedido nuevo incluye "Domicilio (Palmira): $5.00" y no "Impuestos"; uno antiguo con `tax: 1.8` sigue mostrando "Impuestos: $1.80"; correo de Functions de pedido nuevo muestra el domicilio y no el impuesto.
- [ ] Ver fallar; implementar; ver pasar; `tsc` (web y `functions`); commit `Show delivery on orders, WhatsApp and emails`.

### Task 7: Verificación y despliegue

- [ ] `npm test`, `npx tsc --noEmit`, `(cd functions && npx tsc --noEmit)`, `npm run lint`, `npm run build` → todo pasa.
- [ ] Pedir confirmación al usuario y desplegar reglas: `npx firebase deploy --only firestore:rules`.
- [ ] Prueba en el navegador: configurar precios en Admin → Domicilio; crear destinatario con municipio; pedido con domicilio; destinatario antiguo bloqueado; municipio desactivado bloqueado.
- [ ] Recordar al usuario: tras fusionar, desplegar Functions (correos) y configurar precios antes de que entren pedidos.
