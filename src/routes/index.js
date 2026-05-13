import express from "express";
import authRoutes from "./authroutes.js";
import userroutes from "./userroutes.js"
import productroutes from "./productroutes.js";
import varientroutes from "./productvarientroutes.js"
import cartroutes from "./cartroutes.js";
import orderroutes from "./orderroutes.js";
import reviewroutes from "./reviewroutes.js";
import categoryroutes from "./categoryroutes.js"
import adminroutes from "./adminroutes.js"
import wishlistroutes from "./wishlistroutes.js";
import ProductVideoRoutes from "./ProductVideoRoutes.js"

const router = express.Router();


router.use("/auth", authRoutes);
router.use("/user",userroutes)
router.use("/products",productroutes);
router.use("/variant",varientroutes)
router.use("/cart",cartroutes);
router.use("/orders",orderroutes);
router.use("/review",reviewroutes);
router.use("/category",categoryroutes);
router.use("/admin",adminroutes)
router.use("/wishlist",wishlistroutes);
router.use("/product-videos",ProductVideoRoutes)



export default router;