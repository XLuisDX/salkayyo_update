import { Resend } from 'resend'
import { render } from '@react-email/render'
import { escapeHtml } from '@/lib/utils'
import {
  WelcomeEmail,
  VerifyEmail,
  ResetPasswordEmail,
  PasswordChangedEmail,
  OrderConfirmationEmail,
  OrderShippedEmail,
  OrderDeliveredEmail,
  OrderCancelledEmail,
  NewOrderAdminEmail,
  NewsletterWelcomeEmail,
  WholesaleRequestAdminEmail,
  WholesaleRequestConfirmationEmail,
} from '@/emails'

// Created on first send, not at import: `next build` loads every API route to
// collect page data, and `new Resend()` throws when RESEND_API_KEY is missing,
// which would fail the whole build (e.g. a Vercel environment without the key).
let resend: Resend | undefined

function resendClient() {
  if (!process.env.RESEND_API_KEY) throw new Error('RESEND_API_KEY is not set')
  return (resend ??= new Resend(process.env.RESEND_API_KEY))
}

// resend.emails.send() resolves with { data, error } instead of throwing on
// API errors (e.g. an unverified sending domain) — check it explicitly so
// failed sends surface instead of being silently reported as successful.
async function sendEmail(payload: Parameters<Resend['emails']['send']>[0], idempotencyKey?: string) {
  const result = await resendClient().emails.send(payload, idempotencyKey ? { idempotencyKey } : undefined)
  if (result.error) {
    throw new Error(result.error.message || 'Failed to send email')
  }
  return result
}

const FROM_ADDRESSES = {
  noreply: "Tienda Salkayyo <noreply@salkayyo.com>",
  orders: "Tienda Salkayyo <orders@salkayyo.com>",
  welcome: "Tienda Salkayyo <welcome@salkayyo.com>",
  support: "Tienda Salkayyo <support@salkayyo.com>",
};

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || "https://salkayyo.com";
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || "admin@salkayyo.com";

interface OrderItem {
  title: string;
  quantity: number;
  price: number;
  image?: string;
}

interface RecipientData {
  fullName: string;
  address: string;
  city: string;
  state: string;
  zipCode: string;
  country: string;
  phone: string;
}

// ============================================
// AUTHENTICATION EMAILS
// ============================================

export async function sendWelcomeEmail(email: string, name: string) {
  const html = await render(WelcomeEmail({ name, appUrl: APP_URL }));

  return sendEmail({
    from: FROM_ADDRESSES.welcome,
    to: email,
    subject: "¡Bienvenido a Tienda Salkayyo! 🎉",
    html,
  });
}

export async function sendVerificationEmail(
  email: string,
  name: string,
  verificationLink: string,
) {
  const html = await render(VerifyEmail({ name, verificationLink }));

  return sendEmail({
    from: FROM_ADDRESSES.noreply,
    to: email,
    subject: "Verifica tu correo - Tienda Salkayyo",
    html,
  });
}

export async function sendPasswordResetEmail(
  email: string,
  name: string,
  resetLink: string,
) {
  const html = await render(ResetPasswordEmail({ name, resetLink }));

  return sendEmail({
    from: FROM_ADDRESSES.noreply,
    to: email,
    subject: "Restablece tu contraseña - Tienda Salkayyo",
    html,
  });
}

export async function sendPasswordChangedEmail(
  email: string,
  name: string,
  changedAt: string,
  ipAddress?: string,
) {
  const html = await render(
    PasswordChangedEmail({ name, changedAt, ipAddress, appUrl: APP_URL }),
  );

  return sendEmail({
    from: FROM_ADDRESSES.noreply,
    to: email,
    subject: "🔒 Tu contraseña ha cambiado - Tienda Salkayyo",
    html,
  });
}

// ============================================
// ORDER EMAILS
// ============================================

export async function sendOrderConfirmationEmail(
  email: string,
  orderId: string,
  customerName: string,
  items: OrderItem[],
  subtotal: number,
  tax: number,
  total: number,
  recipientData: RecipientData,
  currency: "USD" | "EUR" = "USD",
) {
  const html = await render(
    OrderConfirmationEmail({
      orderId,
      customerName,
      items,
      subtotal,
      tax,
      total,
      currency,
      recipientData,
      appUrl: APP_URL,
    }),
  );

  return sendEmail({
    from: FROM_ADDRESSES.orders,
    to: email,
    subject: `Pedido confirmado #${orderId.slice(0, 8).toUpperCase()} ✅`,
    html,
  });
}

export async function sendOrderShippedEmail(
  email: string,
  orderId: string,
  customerName: string,
  recipientData: RecipientData,
  trackingNumber?: string,
  carrier?: string,
  estimatedDelivery?: string,
) {
  const html = await render(
    OrderShippedEmail({
      orderId,
      customerName,
      recipientData,
      trackingNumber,
      carrier,
      estimatedDelivery,
      appUrl: APP_URL,
    }),
  );

  return sendEmail({
    from: FROM_ADDRESSES.orders,
    to: email,
    subject: `¡Tu pedido #${orderId.slice(0, 8).toUpperCase()} ha sido enviado! 📦`,
    html,
  });
}

export async function sendOrderDeliveredEmail(
  email: string,
  orderId: string,
  customerName: string,
  deliveredAt: string,
) {
  const html = await render(
    OrderDeliveredEmail({
      orderId,
      customerName,
      deliveredAt,
      appUrl: APP_URL,
    }),
  );

  return sendEmail({
    from: FROM_ADDRESSES.orders,
    to: email,
    subject: `¡Tu pedido #${orderId.slice(0, 8).toUpperCase()} ha sido entregado! 🎉`,
    html,
  });
}

export async function sendOrderCancelledEmail(
  email: string,
  orderId: string,
  customerName: string,
  items: OrderItem[],
  total: number,
  reason?: string,
  refundStatus?: "pending" | "processed" | "completed",
  currency: "USD" | "EUR" = "USD",
) {
  const html = await render(
    OrderCancelledEmail({
      orderId,
      customerName,
      items,
      total,
      currency,
      reason,
      refundStatus,
      appUrl: APP_URL,
    }),
  );

  return sendEmail({
    from: FROM_ADDRESSES.orders,
    to: email,
    subject: `El pedido #${orderId.slice(0, 8).toUpperCase()} ha sido cancelado`,
    html,
  });
}

// ============================================
// ADMIN EMAILS
// ============================================

export async function sendNewOrderAdminNotification(
  orderId: string,
  customerName: string,
  customerEmail: string,
  items: OrderItem[],
  subtotal: number,
  tax: number,
  total: number,
  recipientData: RecipientData,
  paymentMethod: string,
  createdAt: string,
  currency: "USD" | "EUR" = "USD",
) {
  const html = await render(
    NewOrderAdminEmail({
      orderId,
      customerName,
      customerEmail,
      items,
      subtotal,
      tax,
      total,
      currency,
      recipientData,
      paymentMethod,
      createdAt,
      appUrl: APP_URL,
    }),
  );

  return sendEmail({
    from: FROM_ADDRESSES.orders,
    to: ADMIN_EMAIL,
    subject: `🔔 Nuevo pedido #${orderId.slice(0, 8).toUpperCase()} - ${currency === "EUR" ? "\u20ac" : "$"}${total.toFixed(2)}`,
    html,
  });
}

// ============================================
// MARKETING EMAILS
// ============================================

export async function sendNewsletterWelcomeEmail(email: string, token: string) {
  const unsubscribeLink = `${APP_URL}/api/email/newsletter/unsubscribe?token=${token}`;

  const html = await render(
    NewsletterWelcomeEmail({
      email,
      unsubscribeLink,
      appUrl: APP_URL,
    }),
  );

  return sendEmail(
    {
      from: FROM_ADDRESSES.welcome,
      to: email,
      subject:
        "¡Ya estás dentro! Bienvenido a la lista VIP de Tienda Salkayyo 🎉",
      html,
    },
    `newsletter/${token}`,
  );
}

// ============================================
// WHOLESALE
// ============================================

export async function sendWholesaleRequestAdminEmail(
  companyName: string,
  contactName: string,
  email: string,
  phone: string,
  message: string,
) {
  const html = await render(
    WholesaleRequestAdminEmail({
      companyName,
      contactName,
      email,
      phone,
      message,
      appUrl: APP_URL,
    }),
  );

  return sendEmail({
    from: FROM_ADDRESSES.support,
    to: ADMIN_EMAIL,
    replyTo: email,
    subject: `🏢 Nueva solicitud de mayoreo - ${companyName}`,
    html,
  });
}

export async function sendWholesaleRequestConfirmationEmail(
  email: string,
  contactName: string,
) {
  const html = await render(
    WholesaleRequestConfirmationEmail({
      contactName,
      appUrl: APP_URL,
    }),
  );

  return sendEmail({
    from: FROM_ADDRESSES.support,
    to: email,
    subject: "Recibimos tu solicitud de mayoreo - Tienda Salkayyo",
    html,
  });
}

// ============================================
// CONTACT FORM
// ============================================

export async function sendContactFormEmail(
  name: string,
  email: string,
  subject: string,
  message: string
) {
  const html = `
    <div style="font-family: sans-serif; max-width: 560px; margin: 0 auto;">
      <h2 style="color: #101820;">Nuevo mensaje del formulario de contacto</h2>
      <p><strong>Nombre:</strong> ${escapeHtml(name)}</p>
      <p><strong>Correo:</strong> ${escapeHtml(email)}</p>
      <p><strong>Asunto:</strong> ${escapeHtml(subject)}</p>
      <p><strong>Mensaje:</strong></p>
      <p style="white-space: pre-wrap; background: #f5f5f5; padding: 16px; border-radius: 8px;">${escapeHtml(message)}</p>
    </div>
  `

  return sendEmail({
    from: FROM_ADDRESSES.support,
    to: ADMIN_EMAIL,
    replyTo: email,
    subject: `Formulario de contacto: ${subject}`,
    html,
  });
}

// ============================================
// UTILITY EXPORTS
// ============================================

export const emailService = {
  // Auth
  sendWelcomeEmail,
  sendVerificationEmail,
  sendPasswordResetEmail,
  sendPasswordChangedEmail,
  // Orders
  sendOrderConfirmationEmail,
  sendOrderShippedEmail,
  sendOrderDeliveredEmail,
  sendOrderCancelledEmail,
  // Admin
  sendNewOrderAdminNotification,
  // Marketing
  sendNewsletterWelcomeEmail,
  // Wholesale
  sendWholesaleRequestAdminEmail,
  sendWholesaleRequestConfirmationEmail,
  // Contact
  sendContactFormEmail,
}

export default emailService
