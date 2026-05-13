import express from "express";
import {
  createVariant,
  getVariantsByProduct,
  updateVariant,
  deleteVariant
} from "../controllers/Productvarientcontroller.js";

import { authenticate } from "../middlewares/authmiddleware.js";

const router = express.Router();

router.post("/create", authenticate, createVariant);
router.get("/read/:productId", getVariantsByProduct);
router.put("/update/:id", authenticate, updateVariant);
router.delete("/delete/:id", authenticate, deleteVariant);

export default router;
