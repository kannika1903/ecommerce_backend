import express from "express";
import {
  createOrder,
  getAllOrders,
  getOrderById,
  updateOrderStatus,
  deleteOrder,
  createStripeSession, 
  getMyOrders,getOrdersForSeller,getSellerStats
} from "../controllers/ordercontroller.js";

import { authenticate } from "../middlewares/authmiddleware.js";
import { requireRole } from "../middlewares/rolemiddleware.js";

const router = express.Router();


// 💳 CREATE STRIPE CHECKOUT SESSION
router.post("/create-stripe-session", authenticate, requireRole("Customer"), createStripeSession);

// 🛍️ CREATE ORDER (COD)
router.post("/create", authenticate, requireRole("Customer"), createOrder);


// 📦 GET ALL ORDERS (Admin)
router.get("/all", authenticate, requireRole("Admin"), getAllOrders);
// 👤 GET ALL ORDERS OF LOGGED-IN USER (My Orders)
router.get("/my-orders", authenticate, requireRole("Customer"), getMyOrders);

// add near other routes in orderroutes.js
router.get("/seller", authenticate, requireRole("Seller"), getOrdersForSeller);
router.get("/seller/dashboard", authenticate, requireRole("Seller"), getSellerStats);




//👤 GET USER ORDERS (Customer / My Orders)
router.get("/:id", authenticate, requireRole("Customer","Admin"), getOrderById);


// 🚚 UPDATE ORDER STATUS
router.put(
  "/update/:id",
  authenticate,
  requireRole("Admin", "Seller", "Customer"),
  updateOrderStatus
);


// ❌ DELETE ORDER (Admin)
router.delete("/delete/:id", authenticate, requireRole("Admin"), deleteOrder);

export default router;
