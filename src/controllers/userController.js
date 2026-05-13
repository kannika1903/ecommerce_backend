import prisma from "../config/prisma.js";
import { HttpException } from "../utils/httpexception.js";
import fs from "fs";
import path from "path";

const BASE_URL = process.env.BASE_URL || "http://localhost:5000";  

const removeFileIfExists = (relativePath) => {
  if (!relativePath) return;
  const p = relativePath.startsWith("/") ? relativePath.slice(1) : relativePath;
  const filePath = path.join(process.cwd(), p);
  if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
};

// ==================== GET PROFILE ====================
export const getProfile = async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        address: true,
        shopName: true,
        profileImg: true,
        role: { select: { name: true } },
        createdAt: true,
        updatedAt: true,
      },
    });

    if (!user) throw new HttpException(404, "User not found");

    // Add full URL
    if (user.profileImg) {
      user.profileImg = `${BASE_URL}${user.profileImg}`;
    }

    res.json({ success: true, user });
  } catch (err) {
    next(err);
  }
};

// ==================== UPDATE PROFILE ====================
export const updateProfile = async (req, res, next) => {
  try {
    const { name, phone, address, shopName } = req.body;
    const data = { name, phone };

    if (req.user.role === "Customer") data.address = address;
    if (req.user.role === "Seller") data.shopName = shopName;

    if (req.file) {
      data.profileImg = `/uploads/${req.file.filename}`;

      const old = await prisma.user.findUnique({
        where: { id: req.user.id },
      });

      if (old.profileImg) removeFileIfExists(old.profileImg);
    }

    const updatedUser = await prisma.user.update({
      where: { id: req.user.id },
      data,
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        address: true,
        shopName: true,
        profileImg: true,
        role: { select: { name: true } },
        updatedAt: true,
      },
    });

    if (updatedUser.profileImg) {
      updatedUser.profileImg = `${BASE_URL}${updatedUser.profileImg}`;
    }

    res.json({ success: true, message: "Profile updated", user: updatedUser });
  } catch (err) {
    next(err);
  }
};
