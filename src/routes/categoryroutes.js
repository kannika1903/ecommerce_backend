import express from "express";
import {
  createCategory,
  getCategories,
  getCategoryById,
  getCategoryByPath,
  updateCategory,
  deleteCategory
} from "../controllers/categorycontroller.js";

import { authenticate } from "../middlewares/authmiddleware.js";
import { requireRole } from "../middlewares/rolemiddleware.js";

const router = express.Router();






// Admin only
router.post("/create", authenticate, requireRole("Admin"), createCategory);

router.get("/read", getCategories);
router.get("/read/:id", getCategoryById);
router.get("/path", getCategoryByPath);

router.put("/update/:id", authenticate, requireRole("Admin"), updateCategory);
router.delete("/delete/:id", authenticate, requireRole("Admin"), deleteCategory);

export default router;
