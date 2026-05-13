import express from "express";
import {
  addToWishlist,
  getWishlist,
  removeFromWishlist
} from "../controllers/wishlistcontroller.js";
import { authenticate } from "../middlewares/authmiddleware.js";
import { requireRole } from "../middlewares/rolemiddleware.js";

const router = express.Router();

router.post("/create", authenticate, requireRole("Customer"),addToWishlist);
router.get("/read", authenticate,requireRole("Customer"), getWishlist);
router.delete("/delete/:productId", authenticate,requireRole("Customer"), removeFromWishlist);

export default router;
