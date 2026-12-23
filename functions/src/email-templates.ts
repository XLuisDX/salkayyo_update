export function escapeHtml(value: unknown): string {
  return String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')
}

// Email Templates for Firebase Functions
// These are HTML templates that match the React Email design

const COLORS = {
  bg: '#0a0a0a',
  container: '#141414',
  border: '#262626',
  lime: '#99FF00',
  limeBg: '#1a2e05',
  white: '#ffffff',
  gray: '#a3a3a3',
  lightGray: '#d4d4d4',
  darkGray: '#666666',
  green: '#00FF88',
  greenBg: '#052e1a',
  blue: '#00AAFF',
  blueBg: '#051a2e',
  orange: '#FF9900',
  orangeBg: '#2e1a05',
}

const baseTemplate = (content: string, preview: string) => `
<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${preview}</title>
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Ubuntu, sans-serif; margin: 0; padding: 20px; background-color: ${COLORS.bg};">
  <table role="presentation" cellspacing="0" cellpadding="0" border="0" align="center" style="width: 100%; max-width: 600px; margin: 0 auto; background-color: ${COLORS.container}; border-radius: 16px; border: 1px solid ${COLORS.border}; overflow: hidden;">
    <!-- Header -->
    <tr>
      <td style="background-color: ${COLORS.bg}; padding: 32px 40px; text-align: center; border-bottom: 1px solid ${COLORS.border};">
        <img src="https://salkayyo.com/logo-email.png" width="100" height="100" alt="Salkayyo" style="display: block; margin: 0 auto;" />
      </td>
    </tr>
    <!-- Content -->
    <tr>
      <td style="padding: 40px;">
        ${content}
      </td>
    </tr>
    <!-- Footer -->
    <tr>
      <td style="background-color: ${COLORS.bg}; padding: 32px 40px; text-align: center; border-top: 1px solid ${COLORS.border};">
        <p style="color: ${COLORS.darkGray}; font-size: 12px; margin: 0 0 8px 0;">© ${new Date().getFullYear()} Tienda Salkayyo. Todos los derechos reservados.</p>
        <p style="color: #888888; font-size: 12px; margin: 0 0 8px 0;">¿Necesitas ayuda? Escríbenos a support@salkayyo.com</p>
        <p style="color: #444444; font-size: 11px; margin: 0;">Tienda Salkayyo • Tu destino de compras premium</p>
      </td>
    </tr>
  </table>
</body>
</html>
`;

export function welcomeEmailTemplate(name: string, appUrl: string) {
  const greetingName = name ? `, ${escapeHtml(name)}` : "";
  const content = `
    <!-- Badge -->
    <div style="text-align: center; margin-bottom: 24px;">
      <span style="background-color: ${COLORS.limeBg}; color: ${COLORS.lime}; padding: 8px 16px; border-radius: 20px; font-size: 12px; font-weight: 600; letter-spacing: 1px;">✨ Bienvenida</span>
    </div>

    <!-- Heading -->
    <h1 style="color: ${COLORS.white}; font-size: 28px; font-weight: 700; text-align: center; margin: 0 0 24px 0;">
      ¡Bienvenido a <span style="color: ${COLORS.lime};">Tienda Salkayyo</span>${greetingName}!
    </h1>

    <p style="color: ${COLORS.gray}; font-size: 16px; line-height: 26px; text-align: center; margin: 0 0 24px 0;">
      Nos encanta que te unas a nuestra comunidad de compradores inteligentes. Tu cuenta se creó correctamente y ya puedes explorar nuestra colección seleccionada.
    </p>

    <hr style="border: none; border-top: 1px solid ${COLORS.border}; margin: 32px 0;" />

    <!-- Features -->
    <div style="background-color: #1a1a1a; padding: 24px; border-radius: 12px; border: 1px solid ${COLORS.border};">
      <p style="color: ${COLORS.white}; font-size: 16px; font-weight: 600; margin: 0 0 20px 0;">Lo que puedes hacer ahora:</p>

      <div style="margin-bottom: 16px;">
        <span style="font-size: 24px; vertical-align: top; margin-right: 12px;">🛍️</span>
        <span style="color: ${COLORS.lightGray}; font-size: 14px;"><strong>Compra productos exclusivos</strong><br/>Explora nuestra colección premium con precios competitivos</span>
      </div>

      <div style="margin-bottom: 16px;">
        <span style="font-size: 24px; vertical-align: top; margin-right: 12px;">📦</span>
        <span style="color: ${COLORS.lightGray}; font-size: 14px;"><strong>Rastrea tus pedidos</strong><br/>Actualizaciones en tiempo real de tus compras</span>
      </div>

      <div>
        <span style="font-size: 24px; vertical-align: top; margin-right: 12px;">💰</span>
        <span style="color: ${COLORS.lightGray}; font-size: 14px;"><strong>Pedidos por WhatsApp</strong><br/>Envía tu pedido a nuestro equipo de ventas con un solo toque</span>
      </div>
    </div>

    <hr style="border: none; border-top: 1px solid ${COLORS.border}; margin: 32px 0;" />

    <!-- CTA -->
    <div style="text-align: center; margin: 32px 0;">
      <a href="${appUrl}/products" style="background-color: ${COLORS.lime}; color: #000000; padding: 14px 32px; border-radius: 8px; text-decoration: none; font-weight: 600; font-size: 14px; display: inline-block;">
        Empezar a comprar
      </a>
    </div>

    <p style="color: ${COLORS.darkGray}; font-size: 13px; text-align: center; margin: 24px 0 0 0;">
      ¿Tienes preguntas? Solo responde a este correo — ¡estamos aquí para ayudarte!
    </p>
  `;

  return baseTemplate(content, `¡Bienvenido a Tienda Salkayyo${greetingName}!`);
}

/** Amounts in the payment currency recorded at checkout. */
export interface OrderTotals {
  subtotal: number;
  currency?: "USD" | "EUR";
  taxRate?: number;
  tax?: number;
  deliveryFee?: number;
  deliveryMunicipality?: string;
  total: number;
}

const summaryRow = (label: string, amount: string) => `
        <tr>
          <td style="color: #888888; font-size: 14px; padding: 4px 0;">${escapeHtml(label)}</td>
          <td></td>
          <td style="color: ${COLORS.white}; font-size: 14px; padding: 4px 0; text-align: right;">${amount}</td>
        </tr>`;

export function orderConfirmationTemplate(
  orderId: string,
  customerName: string,
  items: Array<{
    title: string;
    variant?: string;
    variantLabel?: string;
    quantity: number;
    price: number;
  }>,
  {
    subtotal,
    currency,
    taxRate,
    tax = 0,
    deliveryFee,
    deliveryMunicipality,
    total,
  }: OrderTotals,
  recipientData: {
    fullName: string;
    address: string;
    city: string;
    state: string;
    zipCode: string;
    country: string;
    phone: string;
  },
  appUrl: string,
) {
  const orderNumber = orderId.slice(0, 8).toUpperCase();

  const symbol = currency === "EUR" ? "\u20ac" : "$";
  const itemsHtml = items
    .map(
      (item) => `
      <tr>
        <td style="color: ${COLORS.white}; font-size: 14px; padding: 8px 0;">${escapeHtml(item.title)}${
          item.variant
            ? `<br><span style="color: ${COLORS.darkGray}; font-size: 12px;">${escapeHtml(item.variantLabel ? `${item.variantLabel}: ${item.variant}` : item.variant)}</span>`
            : ""
        }</td>
        <td style="color: ${COLORS.darkGray}; font-size: 14px; padding: 8px 0; text-align: center;">×${item.quantity}</td>
        <td style="color: ${COLORS.white}; font-size: 14px; font-weight: 600; padding: 8px 0; text-align: right;">${symbol}${(item.price * item.quantity).toFixed(2)}</td>
      </tr>
    `,
    )
    .join("");

  const content = `
    <!-- Badge -->
    <div style="text-align: center; margin-bottom: 24px;">
      <span style="background-color: ${COLORS.limeBg}; color: ${COLORS.lime}; padding: 8px 16px; border-radius: 20px; font-size: 12px; font-weight: 600; letter-spacing: 1px;">✅ Pedido confirmado</span>
    </div>

    <!-- Heading -->
    <h1 style="color: ${COLORS.white}; font-size: 28px; font-weight: 700; text-align: center; margin: 0 0 24px 0;">
      ¡Gracias por tu pedido!
    </h1>

    <p style="color: ${COLORS.gray}; font-size: 16px; line-height: 26px; margin: 0 0 16px 0;">
      Hola, ${escapeHtml(customerName)}:
    </p>
    <p style="color: ${COLORS.gray}; font-size: 16px; line-height: 26px; margin: 0 0 24px 0;">
      Recibimos tu pedido y ya lo estamos preparando. Te avisaremos cuando sea enviado.
    </p>

    <!-- Order Box -->
    <div style="background-color: #1a1a1a; padding: 24px; border-radius: 12px; border: 1px solid ${COLORS.border}; text-align: center; margin-bottom: 32px;">
      <p style="color: ${COLORS.darkGray}; font-size: 12px; font-weight: 600; letter-spacing: 1px; text-transform: uppercase; margin: 0 0 8px 0;">Número de pedido</p>
      <p style="color: ${COLORS.lime}; font-size: 32px; font-weight: 700; letter-spacing: 2px; margin: 0 0 12px 0;">${orderNumber}</p>
      <p style="color: #888888; font-size: 13px; margin: 0;">Pago confirmado</p>
    </div>

    <!-- Items -->
    <p style="color: ${COLORS.white}; font-size: 16px; font-weight: 600; margin: 0 0 16px 0;">Resumen del pedido</p>
    <div style="background-color: #1a1a1a; padding: 20px; border-radius: 8px; border: 1px solid ${COLORS.border};">
      <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
        ${itemsHtml}
        <tr>
          <td colspan="3" style="border-top: 1px solid ${COLORS.border}; padding-top: 16px;"></td>
        </tr>
        <tr>
          <td style="color: #888888; font-size: 14px; padding: 4px 0;">Subtotal</td>
          <td></td>
          <td style="color: ${COLORS.white}; font-size: 14px; padding: 4px 0; text-align: right;">${symbol}${subtotal.toFixed(2)}</td>
        </tr>
        ${tax > 0 ? summaryRow(taxRate == null ? "Impuestos" : `Impuestos (${taxRate}%)`, `${symbol}${tax.toFixed(2)}`) : ""}
        ${
          typeof deliveryFee === "number"
            ? summaryRow(
                `Domicilio (${deliveryMunicipality ?? ""})`,
                deliveryFee === 0
                  ? "Gratis"
                  : `${symbol}${deliveryFee.toFixed(2)}`,
              )
            : ""
        }
        <tr>
          <td style="color: ${COLORS.white}; font-size: 16px; font-weight: 600; padding: 16px 0 0 0;">Total</td>
          <td></td>
          <td style="color: ${COLORS.lime}; font-size: 20px; font-weight: 700; padding: 16px 0 0 0; text-align: right;">${symbol}${total.toFixed(2)}</td>
        </tr>
      </table>
    </div>

    <hr style="border: none; border-top: 1px solid ${COLORS.border}; margin: 32px 0;" />

    <!-- Shipping Address -->
    <p style="color: ${COLORS.white}; font-size: 16px; font-weight: 600; margin: 0 0 16px 0;">Dirección de envío</p>
    <div style="background-color: #1a1a1a; padding: 20px; border-radius: 8px; border: 1px solid ${COLORS.border};">
      <p style="color: ${COLORS.lightGray}; font-size: 14px; line-height: 24px; margin: 0;">
        ${escapeHtml(recipientData.fullName)}<br/>
        ${escapeHtml(recipientData.address)}<br/>
        ${escapeHtml(recipientData.city)}, ${escapeHtml(recipientData.state)} ${escapeHtml(recipientData.zipCode)}<br/>
        ${escapeHtml(recipientData.country)}<br/>
        📞 ${escapeHtml(recipientData.phone)}
      </p>
    </div>

    <!-- CTA -->
    <div style="text-align: center; margin: 32px 0;">
      <a href="${appUrl}/es/orders/${orderId}" style="background-color: ${COLORS.lime}; color: #000000; padding: 14px 32px; border-radius: 8px; text-decoration: none; font-weight: 600; font-size: 14px; display: inline-block;">
        Ver mi pedido
      </a>
    </div>

    <p style="color: ${COLORS.darkGray}; font-size: 13px; text-align: center; margin: 0;">
      ¿Tienes preguntas sobre tu pedido? Responde a este correo o contacta a nuestro equipo de soporte.
    </p>
  `;

  return baseTemplate(
    content,
    `Pedido confirmado #${orderNumber} - ¡Gracias por tu compra!`,
  );
}

export function orderShippedTemplate(
  orderId: string,
  customerName: string,
  recipientData: {
    fullName: string;
    address: string;
    city: string;
    state: string;
    zipCode: string;
    country: string;
  },
  trackingNumber?: string,
  carrier?: string,
  estimatedDelivery?: string,
) {
  const orderNumber = orderId.slice(0, 8).toUpperCase();

  const content = `
    <!-- Badge -->
    <div style="text-align: center; margin-bottom: 24px;">
      <span style="background-color: ${COLORS.limeBg}; color: ${COLORS.lime}; padding: 8px 16px; border-radius: 20px; font-size: 12px; font-weight: 600; letter-spacing: 1px;">📦 Enviado</span>
    </div>

    <!-- Heading -->
    <h1 style="color: ${COLORS.white}; font-size: 28px; font-weight: 700; text-align: center; margin: 0 0 24px 0;">
      ¡Tu pedido va en camino!
    </h1>

    <p style="color: ${COLORS.gray}; font-size: 16px; line-height: 26px; margin: 0 0 16px 0;">
      Hola, ${escapeHtml(customerName)}:
    </p>
    <p style="color: ${COLORS.gray}; font-size: 16px; line-height: 26px; margin: 0 0 24px 0;">
      ¡Buenas noticias! Tu pedido #${orderNumber} ha sido enviado y ya va en camino hacia ti.
    </p>

    <!-- Tracking Info -->
    <div style="background-color: #1a1a1a; padding: 24px; border-radius: 12px; border: 1px solid ${COLORS.border}; margin-bottom: 32px;">
      <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
        <tr>
          <td width="50%">
            <p style="color: ${COLORS.darkGray}; font-size: 12px; font-weight: 600; letter-spacing: 1px; text-transform: uppercase; margin: 0 0 4px 0;">Número de pedido</p>
            <p style="color: ${COLORS.white}; font-size: 16px; font-weight: 600; margin: 0;">${orderNumber}</p>
          </td>
          ${
            carrier
              ? `
          <td width="50%">
            <p style="color: ${COLORS.darkGray}; font-size: 12px; font-weight: 600; letter-spacing: 1px; text-transform: uppercase; margin: 0 0 4px 0;">Transportista</p>
            <p style="color: ${COLORS.white}; font-size: 16px; font-weight: 600; margin: 0;">${escapeHtml(carrier)}</p>
          </td>
          `
              : ""
          }
        </tr>
      </table>
      ${
        trackingNumber
          ? `
      <hr style="border: none; border-top: 1px solid ${COLORS.border}; margin: 16px 0;" />
      <p style="color: ${COLORS.darkGray}; font-size: 12px; font-weight: 600; letter-spacing: 1px; text-transform: uppercase; margin: 0 0 4px 0;">Número de seguimiento</p>
      <p style="color: ${COLORS.lime}; font-size: 20px; font-weight: 700; letter-spacing: 2px; margin: 0;">${escapeHtml(trackingNumber)}</p>
      `
          : ""
      }
      ${
        estimatedDelivery
          ? `
      <hr style="border: none; border-top: 1px solid ${COLORS.border}; margin: 16px 0;" />
      <p style="color: ${COLORS.darkGray}; font-size: 12px; font-weight: 600; letter-spacing: 1px; text-transform: uppercase; margin: 0 0 4px 0;">Entrega estimada</p>
      <p style="color: ${COLORS.blue}; font-size: 18px; font-weight: 600; margin: 0;">${escapeHtml(estimatedDelivery)}</p>
      `
          : ""
      }
    </div>

    <hr style="border: none; border-top: 1px solid ${COLORS.border}; margin: 32px 0;" />

    <!-- Shipping Address -->
    <p style="color: ${COLORS.white}; font-size: 16px; font-weight: 600; margin: 0 0 16px 0;">Se enviará a</p>
    <div style="background-color: #1a1a1a; padding: 20px; border-radius: 8px; border: 1px solid ${COLORS.border};">
      <p style="color: ${COLORS.lightGray}; font-size: 14px; line-height: 24px; margin: 0;">
        ${escapeHtml(recipientData.fullName)}<br/>
        ${escapeHtml(recipientData.address)}<br/>
        ${escapeHtml(recipientData.city)}, ${escapeHtml(recipientData.state)} ${escapeHtml(recipientData.zipCode)}<br/>
        ${escapeHtml(recipientData.country)}
      </p>
    </div>

    <p style="color: ${COLORS.darkGray}; font-size: 13px; text-align: center; margin: 0;">
      Recibirás otro correo cuando tu pedido sea entregado.
    </p>
  `;

  return baseTemplate(content, `¡Tu pedido #${orderNumber} ha sido enviado!`);
}

export function orderDeliveredTemplate(
  orderId: string,
  customerName: string,
  deliveredAt: string,
) {
  const orderNumber = orderId.slice(0, 8).toUpperCase();

  const content = `
    <!-- Badge -->
    <div style="text-align: center; margin-bottom: 24px;">
      <span style="background-color: ${COLORS.limeBg}; color: ${COLORS.lime}; padding: 8px 16px; border-radius: 20px; font-size: 12px; font-weight: 600; letter-spacing: 1px;">✅ Entregado</span>
    </div>

    <!-- Heading -->
    <h1 style="color: ${COLORS.white}; font-size: 28px; font-weight: 700; text-align: center; margin: 0 0 24px 0;">
      ¡Tu pedido ha llegado!
    </h1>

    <p style="color: ${COLORS.gray}; font-size: 16px; line-height: 26px; margin: 0 0 16px 0;">
      Hola, ${escapeHtml(customerName)}:
    </p>
    <p style="color: ${COLORS.gray}; font-size: 16px; line-height: 26px; margin: 0 0 24px 0;">
      ¡Buenas noticias! Tu pedido #${orderNumber} ha sido entregado. ¡Esperamos que te encante tu compra!
    </p>

    <!-- Delivery Box -->
    <div style="background-color: #1a1a1a; padding: 24px; border-radius: 8px; border: 1px solid ${COLORS.border}; text-align: center; margin-bottom: 32px;">
      <p style="font-size: 48px; margin: 0 0 16px 0;">🎉</p>
      <p style="color: ${COLORS.lime}; font-size: 20px; font-weight: 700; margin: 0 0 8px 0;">Entregado con éxito</p>
      <p style="color: ${COLORS.gray}; font-size: 14px; margin: 0;">Entregado el ${deliveredAt}</p>
    </div>

    <hr style="border: none; border-top: 1px solid ${COLORS.border}; margin: 32px 0;" />

    <p style="color: ${COLORS.darkGray}; font-size: 13px; text-align: center; margin: 24px 0 0 0;">
      ¡Gracias por comprar en Tienda Salkayyo!
    </p>
  `;

  return baseTemplate(content, `¡Tu pedido #${orderNumber} ha sido entregado!`);
}

export function orderCancelledTemplate(
  orderId: string,
  customerName: string,
  total: number,
  reason?: string,
  appUrl?: string,
  currency?: 'USD' | 'EUR'
) {
  const symbol = currency === 'EUR' ? '\u20ac' : '$'
  const orderNumber = orderId.slice(0, 8).toUpperCase()

  const content = `
    <!-- Badge -->
    <div style="text-align: center; margin-bottom: 24px;">
      <span style="background-color: #2e0505; color: #FF4444; padding: 8px 16px; border-radius: 20px; font-size: 12px; font-weight: 600; letter-spacing: 1px;">❌ Pedido cancelado</span>
    </div>

    <!-- Heading -->
    <h1 style="color: ${COLORS.white}; font-size: 28px; font-weight: 700; text-align: center; margin: 0 0 24px 0;">
      Tu pedido ha sido cancelado
    </h1>

    <p style="color: ${COLORS.gray}; font-size: 16px; line-height: 26px; margin: 0 0 16px 0;">
      Hola, ${escapeHtml(customerName)}:
    </p>
    <p style="color: ${COLORS.gray}; font-size: 16px; line-height: 26px; margin: 0 0 24px 0;">
      Tu pedido #${orderNumber} ha sido cancelado.${reason ? ` Motivo: ${escapeHtml(reason)}` : ""}
    </p>

    <!-- Order Box -->
    <div style="background-color: #1a1a1a; padding: 24px; border-radius: 12px; border: 1px solid ${COLORS.border}; text-align: center; margin-bottom: 32px;">
      <p style="color: ${COLORS.darkGray}; font-size: 12px; font-weight: 600; letter-spacing: 1px; text-transform: uppercase; margin: 0 0 8px 0;">Pedido cancelado</p>
      <p style="color: #FF4444; font-size: 28px; font-weight: 700; letter-spacing: 2px; margin: 0 0 8px 0; text-decoration: line-through;">${orderNumber}</p>
      <p style="color: #888888; font-size: 16px; margin: 0;">Total: ${symbol}${total.toFixed(2)}</p>
    </div>

    <!-- Refund Info -->
    <div style="background-color: ${COLORS.limeBg}; padding: 24px; border-radius: 12px; border: 1px solid ${COLORS.lime}; text-align: center;">
      <p style="font-size: 32px; margin: 0 0 12px 0;">💰</p>
      <p style="color: ${COLORS.lime}; font-size: 18px; font-weight: 600; margin: 0 0 12px 0;">Información de reembolso</p>
      <p style="color: #BBFF66; font-size: 14px; line-height: 22px; margin: 0;">
        Si realizaste un pago, el reembolso se procesará automáticamente en un plazo de 3 a 5 días hábiles.
      </p>
    </div>

    <!-- CTA -->
    <div style="text-align: center; margin: 32px 0;">
      <p style="color: #888888; font-size: 14px; margin: 0 0 16px 0;">¿Quieres volver a comprar? Explora nuestros productos más recientes:</p>
      <a href="${appUrl || "https://salkayyo.com"}/products" style="background-color: ${COLORS.lime}; color: #000000; padding: 14px 32px; border-radius: 8px; text-decoration: none; font-weight: 600; font-size: 14px; display: inline-block;">
        Seguir comprando
      </a>
    </div>
  `;

  return baseTemplate(content, `El pedido #${orderNumber} ha sido cancelado`)
}
