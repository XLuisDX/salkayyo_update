# Domicilio por municipio (sin impuesto) — diseño

Fecha: 2026-12-12 · Estado: aprobado por el dueño del producto

## Para qué

Cobrar el coste real de llevar el pedido a casa, que depende de lo lejos que esté
el municipio del destinatario de la tienda (provincia de Cienfuegos, Cuba), y
dejar de cobrar el impuesto del 9 %.

## Decisiones tomadas (dueño)

- **Se quita el impuesto** del carrito, checkout, pedido, WhatsApp y correos.
  Los pedidos antiguos siguen mostrando el impuesto que tenían.
- **Solo se entrega en la provincia de Cienfuegos.** País y provincia fijos
  (Cuba, Cienfuegos); el destinatario elige municipio.
- **El domicilio depende del municipio** y se cobra una vez por pedido.

## Decisiones de diseño (propuestas y aceptadas)

- Municipios fijos en código: Cienfuegos, Abreus, Aguada de Pasajeros, Cruces,
  Cumanayagua, Lajas, Palmira, Rodas.
- **Admin → Domicilio**: por municipio, precio en USD y "entregamos aquí" (sí/no).
  Se guarda en Firestore `settings/delivery`.
- Formulario del destinatario: nombre, teléfono, dirección (calle, número, entre
  calles), municipio (selector), referencia. Sin código postal, estado ni país.
- Carrito: "Domicilio: según el municipio del destinatario".
- Checkout: Subtotal + Domicilio (municipio) = Total, al elegir destinatario.
- El pedido guarda `deliveryFee` y `deliveryMunicipality`; el servidor recalcula
  el domicilio y rechaza si el total no coincide (como hoy con el impuesto).
- Destinatario antiguo sin municipio: el checkout pide editarlo antes de pedir.
- Municipio desactivado o sin precio: no se puede pedir para ese municipio.

## No-objetivos

- Entregas fuera de Cienfuegos, recogida en tienda, domicilio gratis por importe,
  precio por peso o volumen.

## Anti-objetivos

- Que el total que ve el cliente no coincida con el que guarda el servidor.
- Que los pedidos antiguos cambien de total o pierdan su impuesto al mostrarse.

## Enfoque

1. **Precios en Firestore editables por el admin (elegido).** Lectura pública del
   documento `settings/delivery` (el checkout la necesita), escritura solo por una
   ruta API de admin que valida (patrón de `src/app/api/admin/home-content`).
2. Precios fijos en código: cada cambio de precio exige un despliegue; descartado
   porque los precios en Cuba cambian a menudo.
3. Zonas agrupando municipios: más complejo sin necesidad con solo 8 municipios.

## Restricción de despliegue

Hasta que el admin ponga precios, ningún municipio está activo y no se puede
pedir. Hay que configurar Admin → Domicilio justo después de publicar (o antes,
desplegando primero reglas y la página de admin).
