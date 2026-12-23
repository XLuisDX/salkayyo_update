// 1st-gen API: since firebase-functions v6 the package root exports the 2nd-gen
// API. Moving these triggers to 2nd gen would mean deleting and recreating them.
import * as functions from 'firebase-functions/v1'
import { initializeApp } from 'firebase-admin/app'
import { getAuth, type UserRecord } from 'firebase-admin/auth'
import { FieldValue, getFirestore, type DocumentData, type DocumentReference } from 'firebase-admin/firestore'
import type { CreateEmailOptions } from 'resend'
import {
  escapeHtml,
  welcomeEmailTemplate,
  orderConfirmationTemplate,
  orderShippedTemplate,
  orderDeliveredTemplate,
  orderCancelledTemplate,
} from './email-templates'

initializeApp()

const db = getFirestore()

async function sendEmail(key: string, email: CreateEmailOptions) {
  const sent = db.collection('emailDeliveries').doc(key)
  if ((await sent.get()).exists) return
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + process.env.RESEND_API_KEY,
      'Content-Type': 'application/json',
      'Idempotency-Key': key,
    },
    body: JSON.stringify(email),
    signal: AbortSignal.timeout(15_000),
  })
  if (!response.ok) throw new Error('Resend returned ' + response.status)
  await sent.set({ sentAt: FieldValue.serverTimestamp() })
}

async function getUser(uid: string | undefined) {
  // Guest orders (checkout without an account) have no user: no customer
  // emails; the buyer follows the order over WhatsApp.
  if (!uid) return null
  return getAuth().getUser(uid).catch((error): UserRecord | null => {
    if (error.code === 'auth/user-not-found') return null
    throw error
  })
}

const APP_URL = process.env.APP_URL || "https://salkayyo.com";
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || "admin@salkayyo.com";

async function notifyPaidOrder(orderId: string, afterData: DocumentData) {
  if (afterData.status !== "paid") return;
  try {
    // Get user email
    const userData = await getUser(afterData.userId);

    if (userData?.email) {
      // Send confirmation email to customer
      await sendEmail("paid-customer-" + orderId, {
        from: "Tienda Salkayyo <orders@salkayyo.com>",
        to: userData.email,
        subject: `Pedido confirmado #${orderId.slice(0, 8).toUpperCase()} ✅`,
        html: orderConfirmationTemplate(
          orderId,
          afterData.recipientData.fullName,
          afterData.items,
          {
            currency: afterData.currency,
            taxRate: afterData.taxRate,
            subtotal: afterData.subtotal,
            tax: afterData.tax,
            deliveryFee: afterData.deliveryFee,
            deliveryMunicipality: afterData.deliveryMunicipality,
            total: afterData.total,
          },
          afterData.recipientData,
          APP_URL,
        ),
      });

      console.log(`Confirmation email sent for order ${orderId}`);

      // Notify admin about new order
      await sendEmail("paid-admin-" + orderId, {
        from: "Tienda Salkayyo <orders@salkayyo.com>",
        to: ADMIN_EMAIL,
        subject: `🔔 Nuevo pedido #${orderId.slice(0, 8).toUpperCase()} - ${afterData.currency === "EUR" ? "\u20ac" : "$"}${afterData.total.toFixed(2)}`,
        html: `
          <h1>¡Nuevo pedido recibido!</h1>
          <p><strong>Pedido #:</strong> ${orderId.slice(0, 8).toUpperCase()}</p>
          <p><strong>Cliente:</strong> ${escapeHtml(afterData.recipientData.fullName)}</p>
          <p><strong>Correo:</strong> ${escapeHtml(userData.email)}</p>
          <p><strong>Total:</strong> ${afterData.currency === "EUR" ? "\u20ac" : "$"}${afterData.total.toFixed(2)}</p>
          <p><strong>Artículos:</strong> ${afterData.items.length}</p>
          <p><a href="${APP_URL}/es/admin/orders">Ver en el panel de administración</a></p>
        `,
      });
    }
  } catch (error) {
    console.error("Error processing paid order:", error);
    throw error;
  }
}

export const onPaidOrderCreated = functions
  .runWith({ failurePolicy: true })
  .firestore.document("orders/{orderId}")
  .onCreate((snapshot, context) =>
    notifyPaidOrder(context.params.orderId, snapshot.data()),
  );

export const onOrderPaid = functions
  .runWith({ failurePolicy: true })
  .firestore.document("orders/{orderId}")
  .onUpdate(async (change, context) => {
    if (change.before.data().status === "paid") return;
    await notifyPaidOrder(context.params.orderId, change.after.data());
  });

// Send shipping notification when order status changes to 'shipped'
export const onOrderShipped = functions
  .runWith({ failurePolicy: true })
  .firestore.document("orders/{orderId}")
  .onUpdate(async (change, context) => {
    const beforeData = change.before.data();
    const afterData = change.after.data();
    const orderId = context.params.orderId;

    if (beforeData.status === "paid" && afterData.status === "shipped") {
      try {
        const userData = await getUser(afterData.userId);

        if (userData?.email) {
          await sendEmail("shipped-" + orderId, {
            from: "Tienda Salkayyo <orders@salkayyo.com>",
            to: userData.email,
            subject: `¡Tu pedido #${orderId.slice(0, 8).toUpperCase()} ha sido enviado! 📦`,
            html: orderShippedTemplate(
              orderId,
              afterData.recipientData.fullName,
              afterData.recipientData,
              afterData.trackingNumber,
              afterData.carrier,
              afterData.estimatedDelivery,
            ),
          });

          console.log(`Shipping notification sent for order ${orderId}`);
        }
      } catch (error) {
        console.error("Error sending shipping notification:", error);
        throw error;
      }
    }
  });

// Send delivery notification when order status changes to 'delivered'
export const onOrderDelivered = functions
  .runWith({ failurePolicy: true })
  .firestore.document("orders/{orderId}")
  .onUpdate(async (change, context) => {
    const beforeData = change.before.data();
    const afterData = change.after.data();
    const orderId = context.params.orderId;

    if (beforeData.status === "shipped" && afterData.status === "delivered") {
      try {
        const userData = await getUser(afterData.userId);

        if (userData?.email) {
          const deliveredAt = new Date(context.timestamp).toLocaleDateString(
            "es-US",
            {
              weekday: "long",
              year: "numeric",
              month: "long",
              day: "numeric",
            },
          );

          await sendEmail("delivered-" + orderId, {
            from: "Tienda Salkayyo <orders@salkayyo.com>",
            to: userData.email,
            subject: `¡Tu pedido #${orderId.slice(0, 8).toUpperCase()} ha sido entregado! 🎉`,
            html: orderDeliveredTemplate(
              orderId,
              afterData.recipientData.fullName,
              deliveredAt,
            ),
          });

          console.log(`Delivery notification sent for order ${orderId}`);
        }
      } catch (error) {
        console.error("Error sending delivery notification:", error);
        throw error;
      }
    }
  });

/**
 * Gives back the stock a WhatsApp order reserved when it was placed
 * (see src/app/api/orders/_order.ts). Safe to run more than once.
 */
async function releaseReservedStock(orderRef: DocumentReference) {
  await db.runTransaction(async (transaction) => {
    const order = (await transaction.get(orderRef)).data();
    if (!order?.inventoryReserved) return;
    const items: Array<{ productId: string; quantity: number }> =
      order.items ?? [];
    // A product bought in several options (colours…) has one line per option
    // but a single stock: give back the units of all its lines at once.
    const units = new Map<string, number>();
    for (const item of items)
      units.set(
        item.productId,
        (units.get(item.productId) ?? 0) + item.quantity,
      );
    const productIds = [...units.keys()];
    const refs = productIds.map((id) => db.collection("products").doc(id));
    const products = refs.length ? await transaction.getAll(...refs) : [];
    products.forEach((product, index) => {
      if (!product.exists) return;
      const stock = Number(
        product.data()?.stockQuantity ?? product.data()?.stock,
      );
      transaction.update(product.ref, {
        stockQuantity:
          (Number.isSafeInteger(stock) ? stock : 0) +
          units.get(productIds[index])!,
        updatedAt: FieldValue.serverTimestamp(),
      });
    });
    transaction.update(orderRef, { inventoryReserved: false });
  });
}

// Return reserved stock and notify the customer when an order is cancelled
export const onOrderCancelled = functions
  .runWith({ failurePolicy: true })
  .firestore.document("orders/{orderId}")
  .onUpdate(async (change, context) => {
    const beforeData = change.before.data();
    const afterData = change.after.data();
    const orderId = context.params.orderId;

    if (beforeData.status !== "cancelled" && afterData.status === "cancelled") {
      await releaseReservedStock(change.after.ref);
      try {
        const userData = await getUser(afterData.userId);

        if (userData?.email) {
          await sendEmail("cancelled-" + context.eventId, {
            from: "Tienda Salkayyo <orders@salkayyo.com>",
            to: userData.email,
            subject: `El pedido #${orderId.slice(0, 8).toUpperCase()} ha sido cancelado`,
            html: orderCancelledTemplate(
              orderId,
              afterData.recipientData.fullName,
              afterData.total,
              afterData.cancellationReason,
              APP_URL,
              afterData.currency,
            ),
          });

          console.log(`Cancellation notification sent for order ${orderId}`);
        }
      } catch (error) {
        console.error("Error sending cancellation notification:", error);
        throw error;
      }
    }
  });

// Welcome email on new user creation
export const onUserCreated = functions
  .runWith({ failurePolicy: true })
  .firestore.document("users/{userId}")
  .onCreate(async (snapshot, context) => {
    const userData = await getUser(snapshot.id);

    if (userData?.email) {
      try {
        await sendEmail("welcome-" + context.eventId, {
          from: "Tienda Salkayyo <welcome@salkayyo.com>",
          to: userData.email,
          subject: "¡Bienvenido a Tienda Salkayyo! 🎉",
          html: welcomeEmailTemplate(userData.displayName || "", APP_URL),
        });

        console.log(`Welcome email sent to ${userData.email}`);
      } catch (error) {
        console.error("Error sending welcome email:", error);
        throw error;
      }
    }
  });
