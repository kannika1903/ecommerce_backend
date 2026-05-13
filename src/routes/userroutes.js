import express from "express";

import { getProfile, updateProfile } from "../controllers/userController.js";
import { authenticate } from "../middlewares/authmiddleware.js";
import { uploadSingle } from "../middlewares/upload.js";
const router = express.Router();

// ✅ Protected routes (Customer & Seller)
router.get("/profile", authenticate, getProfile);
router.put("/update", authenticate, uploadSingle("profileImg"), updateProfile);

export default router;
