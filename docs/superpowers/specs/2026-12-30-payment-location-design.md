# Lugar de pago (dentro o fuera de la isla) — diseño

## Por qué
El cliente quiere que quien paga desde la isla no pague impuesto; quien paga
desde fuera paga un 10 %. Hasta ahora se cobraba a todos (USD 10 %, EUR 9 %).

## Qué
- En el checkout, junto a la moneda, el comprador elige **Dentro de la isla**
  (sin impuesto) o **Fuera de la isla** (con impuesto). Es obligatorio y no hay
  nada premarcado; el total aparece al elegir.
- El impuesto se aplica solo a los productos, nunca al domicilio.
- El porcentaje se sigue editando por moneda en Admin → Domicilio y pagos. El
  valor por defecto pasa a 10 % también en EUR.
- El servidor recalcula el total con la opción elegida y la guarda en el pedido
  (`paymentLocation: 'island' | 'abroad'`). Se muestra en el mensaje de
  WhatsApp, en el pedido y en el admin.
- Los textos dicen "la isla"; no nombran el país.

## Qué no
- No se comprueba desde dónde se paga: ventas lo confirma por WhatsApp.
- Los pedidos anteriores no tienen `paymentLocation` y se muestran como antes.

## Alternativas
- **Elección explícita del comprador** (elegida): simple y es lo que se pidió.
- Deducirlo del método de pago: el pago se acuerda por WhatsApp, la web no lo sabe.
- Deducirlo por IP: falla con VPN y con quien paga por un familiar.

## Al publicar
El EUR guardado en producción es 9 %: cambiarlo a 10 % en el admin después de
desplegar.
