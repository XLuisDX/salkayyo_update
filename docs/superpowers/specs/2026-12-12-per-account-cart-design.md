# Carrito y favoritos separados por cuenta — diseño

Fecha: 2026-12-12 · Estado: aprobado por el dueño del producto

## Problema

El carrito se guarda en `localStorage` con una sola clave (`salkayyo_cart`), así que
la cuenta B ve el carrito que dejó la cuenta A en el mismo dispositivo. Los favoritos
se reflejan en `localStorage` también con la sesión iniciada; al cerrar sesión esa
copia pasa por lista de visitante y se fusiona en la siguiente cuenta (Firestore).

## Decisiones (aprobadas)

- Carrito por cuenta en el dispositivo: `salkayyo_cart:<uid>`; visitante: `salkayyo_cart:guest`.
- Cerrar sesión → carrito de visitante (vacío). El de la cuenta queda para cuando vuelva.
- Iniciar sesión → carrito de la cuenta + lo añadido como visitante (cantidades sumadas,
  tope 999); después se vacía el de visitante.
- Favoritos: `localStorage` solo guarda la lista de visitante (`salkayyo_wishlist:guest`).
  Al cerrar sesión la lista en pantalla se vacía; al iniciar sesión solo se fusionan los
  favoritos de visitante, que después se borran del dispositivo.
- No se sincroniza el carrito entre dispositivos (Firestore): fuera de alcance.

## Datos antiguos (decisión del implementador)

Las claves antiguas compartidas pueden contener datos de otra cuenta. Regla: si al
cargar la app hay sesión iniciada, el carrito antiguo pasa a esa cuenta (es su sesión
actual); si no hay sesión, se descarta. La lista antigua de favoritos se descarta
siempre (con sesión es una copia de Firestore; sin sesión puede ser de otra cuenta).
