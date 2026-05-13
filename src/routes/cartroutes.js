import express from "express";

import { addToCart, getCart,updateCart,removeCartItem } from "../controllers/cartcontroller.js";
import { authenticate } from "../middlewares/authmiddleware.js";
import { requireRole } from "../middlewares/rolemiddleware.js";

const router = express.Router();

router.post("/create", authenticate,requireRole("Customer") ,addToCart);
router.get("/read", authenticate,requireRole("Customer") , getCart);
router.put("/update/:id",authenticate,requireRole("Customer") ,updateCart)
router.delete("/delete/:id", authenticate,requireRole("Customer") , removeCartItem);

export default router;
