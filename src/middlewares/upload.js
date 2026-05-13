// src/middlewares/upload.js
import multer from "multer";
import path from "path";
import fs from "fs";

// ensure uploads dir exists
const UPLOAD_DIR = path.join(process.cwd(), "uploads");
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, UPLOAD_DIR);
  },
  filename: function (req, file, cb) {
    const ext = path.extname(file.originalname);
    const name = `${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`;
    cb(null, name);
  },
});

const fileFilter = (req, file, cb) => {
  const allowed = ["image/jpeg", "image/png", "image/jpg", "image/webp"];
  if (allowed.includes(file.mimetype)) cb(null, true);
  else cb(new Error("Only image files (jpeg, jpg, png, webp) are allowed"));
};

const uploader = multer({ storage, fileFilter });

/* ✅ Single main image */
export const uploadSingle = (fieldName = "image") => {
  return uploader.single(fieldName);
};

/* ✅ Multiple thumbnail images */
export const uploadMultiple = (fieldName = "images", maxCount = 6) => {
  return uploader.array(fieldName, maxCount);
};

/* ✅ Main image + thumbnails together */
export const uploadProductImages = () => {
  return uploader.fields([
    { name: "image", maxCount: 1 },     // main image
    { name: "images", maxCount: 6 },    // thumbnails
  ]);
};
