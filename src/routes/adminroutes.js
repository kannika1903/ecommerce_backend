// src/routes/adminroutes.js
import express from "express";
import { getAllUsers, changeUserRole, getAdminStats,changeUserStatus } from "../controllers/Admincontroller.js";
import { authenticate } from "../middlewares/authmiddleware.js";
import { requireRole } from "../middlewares/rolemiddleware.js";

const router = express.Router();

router.get("/users", authenticate, requireRole("Admin"), getAllUsers);
router.put("/user/role/:id", authenticate, requireRole("Admin"), changeUserRole);
router.get("/dashboard", authenticate, requireRole("Admin"), getAdminStats);
router.put( "/user/status/:id",requireRole("Admin"),changeUserStatus);
  

export default router;
