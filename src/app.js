// src/app.js
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import routes from "./routes/index.js";
import paymentRoutes from "./routes/paymentroutes.js";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const allowedOrigin = process.env.FRONTEND_URL || "http://localhost:5173";

// --- Stripe webhook route must be mounted BEFORE express.json() ---
app.use("/api/payment", paymentRoutes);

// Then parse JSON for all other routes
app.use(express.json());
app.use(cors({
  origin: allowedOrigin,
  credentials: true,
}));

// Static uploads
app.use("/uploads", express.static(path.join(__dirname, "../uploads")));

// All other API routes
app.use("/api", routes);

// Generic error handler
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || "Internal Server Error",
  });
});

export default app;

