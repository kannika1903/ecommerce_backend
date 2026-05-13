import prisma from "../config/prisma.js";
import { HttpException } from "../utils/httpexception.js";
import { sendEmail } from "../utils/email.js";
import { stripe } from "../config/stripe.js";

const validateCartStock = (cartItems) => {
  for (const item of cartItems) {
    const variant = item.variant;
    const productName = variant?.product?.name || "this product";

    if (!variant) {
      throw new HttpException(400, "Product variant no longer exists");
    }

    if (variant.isActive === false) {
      throw new HttpException(400, `${productName} is no longer available`);
    }

    if (item.quantity > variant.stock) {
      throw new HttpException(400, `Not enough stock for ${productName}`);
    }
  }
};

/* ===============================
   💳 CREATE STRIPE CHECKOUT SESSION
================================ */
export const createStripeSession = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { address } = req.body;

    if (!address) throw new HttpException(400, "Address is required");

    const cart = await prisma.cart.findUnique({
      where: { userId },
      include: { cartItems: { include: { variant: { include: { product: true } } } } },
    });

    if (!cart || cart.cartItems.length === 0)
      throw new HttpException(400, "Cart is empty");

    validateCartStock(cart.cartItems);

    const totalPrice = cart.cartItems.reduce((acc, item) => acc + item.variant.price * item.quantity, 0);

    const order = await prisma.order.create({
      data: {
        userId,
        totalPrice,
        address,
        paymentMethod: "STRIPE",
        paymentStatus: "PENDING",
        isPaid: false,
        status: "PENDING",
        orderItems: {
          create: cart.cartItems.map((item) => ({
            variantId: item.variantId,
            name: item.variant.product.name,
            qty: item.quantity,
            price: item.variant.price,
            image: item.variant.product.image,
          })),
        },
      },
    });

    const session = await stripe.checkout.sessions.create({
      payment_method_types: ["card"],
      line_items: cart.cartItems.map((item) => ({
        price_data: {
          currency: "inr",
          product_data: { name: item.variant.product.name },
          unit_amount: Math.round(item.variant.price * 100),
        },
        quantity: item.quantity,
      })),
      mode: "payment",
      success_url: `${process.env.FRONTEND_URL}/order-success/${order.id}`,
      cancel_url: `${process.env.FRONTEND_URL}/order-cancel/${order.id}`,
      customer_email: req.user.email,
      metadata: { orderId: order.id.toString(), userId: userId.toString() },
      payment_intent_data: { metadata: { orderId: order.id.toString(), userId: userId.toString() } },
    });

    await prisma.order.update({ where: { id: order.id }, data: { paymentId: session.id } });

    res.json({ success: true, url: session.url, sessionId: session.id });
  } catch (error) {
    next(error);
  }
};

/* ===============================
   🛍️ CREATE ORDER (COD)
================================ */
export const createOrder = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { address, paymentMethod } = req.body;

    if (!address || !paymentMethod) throw new HttpException(400, "Address and payment method required");

    const cart = await prisma.cart.findUnique({
      where: { userId },
      include: { cartItems: { include: { variant: { include: { product: true } } } } },
    });

    if (!cart || cart.cartItems.length === 0)
      throw new HttpException(400, "Cart is empty");

    validateCartStock(cart.cartItems);

    const totalPrice = cart.cartItems.reduce((acc, item) => acc + item.variant.price * item.quantity, 0);

    const order = await prisma.order.create({
      data: {
        userId,
        totalPrice,
        address,
        paymentMethod: "COD",
        isPaid: false,
        status: "CONFIRMED",
        orderItems: {
          create: cart.cartItems.map((item) => ({
            variantId: item.variantId,
            name: item.variant.product.name,
            qty: item.quantity,
            price: item.variant.price,
            image: item.variant.product.image,
          })),
        },
      },
      include: { orderItems: true },
    });

    // 🔥 Decrement stock for each variant
    for (const item of order.orderItems) {
      await prisma.productVariant.update({
        where: { id: item.variantId },
        data: { stock: { decrement: item.qty } },
      });
    }

    // Clear cart
    await prisma.cartItem.deleteMany({ where: { cartId: cart.id } });

    // Create shipment
    await prisma.shipment.create({
      data: {
        orderId: order.id,
        status: order.status,
        history: { create: { status: order.status, note: "Order created (COD)." } },
      },
    });

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (user?.email) {
      await sendEmail(
        user.email,
        "🛍️ COD Order Placed Successfully!",
        `Hi ${user.name},\nYour COD order (ID: ${order.id}) was placed successfully.\nTotal: ₹${order.totalPrice}\nStatus: ${order.status}`
      );
    }

    res.status(201).json({ success: true, order });
  } catch (error) {
    next(error);
  }
};


// ==========================
// 📦 GET ALL ORDERS (Admin)
// ==========================
export const getAllOrders = async (req, res, next) => {
  try {
    if (req.user.role !== "Admin") throw new HttpException(403, "Only admin can view all orders");

    const orders = await prisma.order.findMany({
      include: { user: true, orderItems: { include: { variant: { include: { product: true } } } } },
      orderBy: { createdAt: "desc" },
    });

    res.json({ success: true, total: orders.length, orders });
  } catch (error) {
    next(error);
  }
};

// ==========================
// 👤 GET USER ORDERS
// ==========================
export const getOrderById = async (req, res) => {
  try {
    const orderId = Number(req.params.id);
    const userId = req.user.id;

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: { orderItems: { include: { variant: { include: { product: true } } } } },
    });

    if (!order) return res.status(404).json({ message: "Order not found" });
    if (req.user.role !== "Admin" && order.userId !== userId)
      return res.status(403).json({ message: "Not authorized" });

    return res.json({ order });
  } catch (err) {
    console.error("Error fetching order:", err);
    return res.status(500).json({ message: "Server error" });
  }
};

// ===============================
// 👤 GET LOGGED-IN USER'S ORDERS
// ===============================
export const getMyOrders = async (req, res, next) => {
  try {
    const userId = req.user.id;

    const orders = await prisma.order.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      include: { orderItems: { include: { variant: { include: { product: true } } } } },
    });

    return res.status(200).json({ success: true, count: orders.length, orders });
  } catch (err) {
    console.error("Error fetching user orders:", err);
    next(err);
  }
};

// ==========================
// Seller & Stats
// ==========================
export const getOrdersForSeller = async (req, res, next) => {
  try {
    const sellerId = req.user.id;

    const orders = await prisma.order.findMany({
      where: { orderItems: { some: { variant: { product: { sellerId } } } } },
      include: { orderItems: { include: { variant: { include: { product: true } } } }, user: true },
      orderBy: { createdAt: "desc" },
    });

    res.json({ success: true, orders, total: orders.length });
  } catch (err) {
    next(err);
  }
};

export const getSellerStats = async (req, res, next) => {
  try {
    const sellerId = req.user.id;

    const totalProducts = await prisma.product.count({ where: { sellerId } });

    const totalOrders = await prisma.orderItem.count({
      where: { variant: { product: { sellerId } } },
    });

    const revenueData = await prisma.orderItem.findMany({
      where: { variant: { product: { sellerId } } },
      select: { price: true, qty: true },
    });

    const totalRevenue = revenueData.reduce((sum, item) => sum + item.price * item.qty, 0);

    const recentOrders = await prisma.order.findMany({
      where: { orderItems: { some: { variant: { product: { sellerId } } } } },
      include: { user: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
      take: 5,
    });

    return res.json({
      stats: { products: totalProducts, orders: totalOrders, revenue: totalRevenue, recentOrders },
    });
  } catch (err) {
    next(err);
  }
};

// ==========================
// 🔄 UPDATE ORDER STATUS
// ==========================
export const updateOrderStatus = async (req, res, next) => {
  try {
    const orderId = parseInt(req.params.id);
    const { address, status, paymentStatus } = req.body;

    const role = req.user.role;  
    const userId = req.user.id;

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        user: true,
        orderItems: { include: { variant: { include: { product: true } } } },
        shipment: { include: { history: true } },
      },
    });

    if (!order) throw new HttpException(404, "Order not found");

    const notify = async (subject, msg) => {
      if (order.user?.email) {
        await sendEmail(order.user.email, subject, `Hello ${order.user.name},\n\n${msg}\n\nRegards,\nE-Commerce Team`);
      }
    };

    const updateShipment = async (newStatus, note) => {
      if (!order.shipment) return;

      await prisma.shipment.update({ where: { orderId }, data: { status: newStatus } });
      await prisma.shipmentHistory.create({ data: { shipmentId: order.shipment.id, status: newStatus, note } });
    };

    // CUSTOMER LOGIC
    if (role === "Customer") {
      if (order.userId !== userId) throw new HttpException(403, "Not allowed");
      if (["IN_TRANSIT", "OUT_FOR_DELIVERY", "DELIVERED"].includes(order.status))
        throw new HttpException(400, "Order cannot be modified after shipping");

      if (status === "CANCELED") {
        for (const item of order.orderItems) {
          await prisma.productVariant.update({
            where: { id: item.variantId },
            data: {
              stock: { increment: item.qty }, // only update stock
            },
          });
        }
      
        const updated = await prisma.order.update({
          where: { id: orderId },
          data: {
            status: "CANCELED",
            paymentStatus: order.paymentStatus === "PAID" ? "REFUND_PENDING" : "UNPAID",
          },
        });
      
      

        await updateShipment("CANCELED", "Order cancelled by customer");
        await notify("Order Cancelled", `Your order #${orderId} is cancelled.`);

        return res.json({ success: true, message: "Order cancelled", order: updated });
      }

      if (address) {
        const updated = await prisma.order.update({ where: { id: orderId }, data: { address } });
        await notify("Address Updated", `New delivery address:\n${address}`);
        return res.json({ success: true, message: "Address updated", order: updated });
      }

      throw new HttpException(400, "Customer can only cancel order or update address");
    }

    // SELLER LOGIC
    if (role === "Seller") {
      if (!status) throw new HttpException(400, "Seller must provide a status");

      const ownsOrderItem = order.orderItems.some(
        (item) => item.variant?.product?.sellerId === userId
      );
      if (!ownsOrderItem) {
        throw new HttpException(403, "Not allowed to update this order");
      }

      const updated = await prisma.order.update({ where: { id: orderId }, data: { status } });
      await updateShipment(status, `Seller updated status to ${status}`);
      await notify("Order Status Updated", `Order #${orderId} status updated to ${status}.`);

      return res.json({ success: true, message: "Seller updated order status", order: updated });
    }

    // ADMIN LOGIC
    if (role === "Admin") {
      const updated = await prisma.order.update({
        where: { id: orderId },
        data: {
          address: address || order.address,
          status: status || order.status,
          paymentStatus: paymentStatus || order.paymentStatus,
        },
      });

      if (status) await updateShipment(status, `Admin updated status to ${status}`);
      await notify("Order Updated", `Order #${orderId} updated by admin.\nStatus: ${updated.status}\nPayment Status: ${updated.paymentStatus}`);

      return res.json({ success: true, message: "Admin updated order", order: updated });
    }

    throw new HttpException(403, "Not allowed to update order");
  } catch (error) {
    console.error("❌ Update Error:", error);
    next(error);
  }
};

// ==========================
// 🗑 DELETE ORDER
// ==========================
export const deleteOrder = async (req, res, next) => {
  try {
    if (req.user.role !== "Admin") throw new HttpException(403, "Only admin can delete orders");

    const id = parseInt(req.params.id);
    if (isNaN(id)) throw new HttpException(400, "Invalid order ID");

    await prisma.shipmentHistory.deleteMany({ where: { shipment: { orderId: id } } });
    await prisma.shipment.deleteMany({ where: { orderId: id } });
    await prisma.orderItem.deleteMany({ where: { orderId: id } });
    await prisma.order.delete({ where: { id } });

    res.json({ success: true, message: "Order deleted successfully" });
  } catch (error) {
    console.error("❌ Delete Error:", error);
    next(error);
  }
};
