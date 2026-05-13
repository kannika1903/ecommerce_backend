// src/routes/paymentroutes.js
import express from "express";
import { stripeWebhook } from "../controllers/paymentcontroller.js";

const router = express.Router();

// Stripe webhook endpoint — must use raw body
router.post(
  "/webhook",
  express.raw({ type: "application/json" }),
  stripeWebhook
);

export default router;
