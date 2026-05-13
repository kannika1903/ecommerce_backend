// src/controllers/paymentcontroller.js

import { stripe } from "../config/stripe.js";
import prisma from "../config/prisma.js";
import { sendEmail } from "../utils/email.js";
import dotenv from "dotenv";
dotenv.config();

export const stripeWebhook = async (req, res) => {
  const sig = req.headers["stripe-signature"];

  let event;
  try {
    // req.body must be raw buffer (express.raw middleware applied when route mounted)
    event = stripe.webhooks.constructEvent(req.body, sig, process.env.STRIPE_WEBHOOK_SECRET);
  } catch (err) {
    console.error("❌ Invalid Stripe signature:", err.message);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  console.log("📩 Stripe Event received:", event.type);

  try {
    let orderId = null;
    let paymentIntentId = null;
    let metadata = {};

    if (event.type === "checkout.session.completed") {
      const session = event.data.object;
      metadata = session.metadata || {};
      orderId = Number(metadata.orderId || null);
      paymentIntentId = session.payment_intent || null;
      if (session.payment_intent && typeof session.payment_intent === "object") {
        paymentIntentId = session.payment_intent.id;
      }
    } else if (event.type === "payment_intent.succeeded") {
      const pi = event.data.object;
      metadata = pi.metadata || {};
      orderId = Number(metadata.orderId || null);
      paymentIntentId = pi.id;
    } else {
      console.log("ℹ️ Unhandled event type:", event.type);
      return res.json({ received: true });
    }

    if (!orderId) {
      console.warn("⚠️ Missing orderId in metadata — ignoring event");
      return res.json({ received: true });
    }

    // Load order
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: { orderItems: true, user: true },
    });

    if (!order) {
      console.warn("❌ Order not found for webhook orderId:", orderId);
      return res.status(404).send("Order not found");
    }

    if (order.isPaid === true && order.paymentStatus === "PAID") {
      console.log("⚠️ Order already PAID, skipping:", orderId);
      return res.json({ received: true });
    }

    // Mark order as paid
    const updated = await prisma.order.update({
      where: { id: orderId },
      data: {
        isPaid: true,
        paymentStatus: "PAID",
        status: "CONFIRMED",
        paymentIntentId: paymentIntentId || order.paymentIntentId || order.paymentId,
      },
      include: { orderItems: true, user: true },
    });

    // Clear cart
    const cart = await prisma.cart.findUnique({
      where: { userId: updated.userId },
    });

    if (cart) {
      await prisma.cartItem.deleteMany({
        where: { cartId: cart.id },
      });
      console.log("🗑️ Cart cleared after successful payment for order", orderId);
    }

    // 🔹 Decrement stock for each product variant
    for (const item of updated.orderItems) {
      try {
        await prisma.productVariant.update({
          where: { id: item.variantId },
          data: { stock: { decrement: item.qty } },
        });
      } catch (e) {
        console.warn("⚠️ Failed to decrement stock for variant", item.variantId, e.message);
      }
    }
    console.log("📉 Stock updated for order", orderId);

    // Upsert shipment
    await prisma.shipment.upsert({
      where: { orderId },
      create: {
        orderId,
        status: "CONFIRMED",
        history: {
          create: {
            status: "CONFIRMED",
            note: "Payment successful, shipment created via webhook",
          },
        },
      },
      update: {
        status: "CONFIRMED",
        history: {
          create: {
            status: "CONFIRMED",
            note: "Payment successful, shipment updated via webhook",
          },
        },
      },
    });

    // Send confirmation email
    if (updated.user?.email) {
      try {
        await sendEmail(
          updated.user.email,
          "Payment Successful — Order Confirmed",
          `Hi ${updated.user.name || updated.user.email},
Your payment for Order #${updated.id} was successful.
Total: ₹${updated.totalPrice}
Status: ${updated.status}
Thank you for shopping with us!`
        );
        console.log("📧 Confirmation email sent to", updated.user.email);
      } catch (e) {
        console.warn("⚠️ Failed to send email:", e.message);
      }
    }

    return res.json({ received: true });
  } catch (err) {
    console.error("❌ Error processing webhook:", err);
    return res.status(500).send("Webhook processing error");
  }
};





