// src/routes/productroutes.js
import express from "express";
import {
  createProduct,
  getProducts,
  getProductById,
  
  getProductsByCategory,
  updateProduct,
  deleteProduct,
  searchProducts
} from "../controllers/productcontroller.js";
import { authenticate } from "../middlewares/authmiddleware.js";
import { requireRole } from "../middlewares/rolemiddleware.js";
import { uploadProductImages } from "../middlewares/upload.js";

const router = express.Router();
// ✅ PRIVATE ROUTES (Seller or Admin)
router.post("/create",authenticate,requireRole("Seller", "Admin"), uploadProductImages(),createProduct);

// ✅ PUBLIC ROUTES
router.get("/read", getProducts);
router.get(
  "/seller",
  authenticate,
  requireRole("Seller"),
  getProducts
);

router.get("/read/:id", getProductById);
router.get("/category/:name", getProductsByCategory);

router.get("/search", searchProducts);




router.put("/update/:id",authenticate,requireRole("Seller", "Admin"), uploadProductImages(),updateProduct);

router.delete("/delete/:id",authenticate,requireRole("Seller", "Admin"),deleteProduct);

export default router;
