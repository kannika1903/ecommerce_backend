import express from "express";
import { authenticate } from "../middlewares/authmiddleware.js";
import {
  createReview,
  getMyReviews,
  getProductReviews,updateReview,deleteReview
} from "../controllers/reviewcontroller.js";

const router = express.Router();

router.post("/create/:productId", authenticate, createReview);
router.get("/read/:productId", getProductReviews);
router.get("/user",authenticate,getMyReviews);


router.put("/update/:reviewId", authenticate, updateReview);
router.delete("/delete/:reviewId", authenticate, deleteReview);

export default router;
