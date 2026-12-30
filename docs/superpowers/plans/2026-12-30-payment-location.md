# Lugar de pago — plan

**Goal:** Cobrar impuesto solo a quien paga fuera de la isla.

**Architecture:** `pricingFor` recibe el lugar de pago y es la única regla (la usan checkout y servidor). El pedido guarda `paymentLocation`.

**Spec:** docs/superpowers/specs/2026-12-30-payment-location-design.md

## Global Constraints
- Impuesto solo sobre productos. Dentro de la isla: 0 % en cualquier moneda.
- Los textos nuevos no nombran el país.

## Review Focus
1. Pedido sin lugar de pago → se rechaza, no se asume uno.
2. Total calculado para "isla" enviado como "fuera" → `CART_CHANGED`, sin pedido.
3. EUR dentro de la isla → sin impuesto, con conversión.
4. Compra sin cuenta → misma regla.
5. Pedidos antiguos → WhatsApp sin línea de lugar de pago.

### Task 1: Regla y servidor
**Files:** `src/lib/pricing.ts`, `src/app/api/orders/_order.ts`, `src/types/index.ts`, `src/services/orders.service.ts`, `tests/whatsapp-orders.test.mjs`

**Produces:** `paymentLocations`, `PaymentLocation`, `pricingFor(currency, pricing, location)`; `Order.paymentLocation?`

- [ ] Tests de los puntos 1–4; verlos fallar; implementar; verlos pasar.

### Task 2: Textos y pantallas
**Files:** `src/lib/whatsapp.ts`, `CheckoutForm.tsx`, `orders/[id]/page.tsx`, `admin/orders/page.tsx`, `src/messages/{es,en}.json`, tests

- [ ] Test del punto 5 y de la línea en WhatsApp; implementar.
- [ ] Selector en el checkout; botón desactivado y total oculto hasta elegir.
- [ ] `npm test`, `tsc`, lint, build y prueba en navegador.
