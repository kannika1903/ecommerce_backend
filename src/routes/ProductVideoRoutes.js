import express from "express";
import { uploadVideo } from "../middlewares/videoupload.js";
import { authenticate } from "../middlewares/authmiddleware.js";
import { requireRole } from "../middlewares/rolemiddleware.js";

import {
  addProductVideo,
  deleteProductVideo,
  getProductVideos,
  uploadProductVideoFile,
} from "../controllers/ProductVideoController.js";

const router = express.Router();

router.get("/:productId", getProductVideos);
router.post("/:productId/url", authenticate, requireRole("Admin", "Seller"), addProductVideo);
// ✅ Upload video file from PC
router.post(
  "/:productId/upload",
  authenticate,
  requireRole("Admin", "Seller"),
  uploadVideo.single("video"),
  uploadProductVideoFile
);
router.delete("/delete/:videoId", authenticate, requireRole("Admin", "Seller"), deleteProductVideo);

export default router;
