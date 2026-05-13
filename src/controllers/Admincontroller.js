// src/controllers/adminController.js
import prisma from "../config/prisma.js";
import { HttpException } from "../utils/httpexception.js";

export const getAllUsers = async (req, res, next) => {
  try {
    // requireRole("Admin") middleware should already protect this route
    const users = await prisma.user.findMany({
      include: { role: true },
      orderBy: { createdAt: "desc" }
    });
    res.json({ success: true, users, total: users.length });
  } catch (err) {
    next(err);
  }
};

export const changeUserRole = async (req, res, next) => {
  try {
    const userId = Number(req.params.id);
    const { roleName } = req.body;
    if (!roleName) throw new HttpException(400, "roleName required");

    const role = await prisma.role.findUnique({ where: { name: roleName } });
    if (!role) throw new HttpException(404, "Role not found");

    const updated = await prisma.user.update({
      where: { id: userId },
      data: { roleId: role.id },
      include: { role: true },
    });

    res.json({ success: true, user: updated });
  } catch (err) {
    next(err);
  }
};

export const getAdminStats = async (req, res, next) => {
  try {
    const users = await prisma.user.count();
    const products = await prisma.product.count();
    const orders = await prisma.order.count();
    res.json({ success: true, users, products, orders });
  } catch (err) {
    next(err);
  }
};



export const changeUserStatus = async (req, res, next) => {
  try {
    const userId = Number(req.params.id);
    const { status } = req.body;

    if (!status) {
      throw new HttpException(400, "status is required");
    }

    if (!["ACTIVE", "BLOCKED"].includes(status)) {
      throw new HttpException(400, "Invalid status");
    }

    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: { status },
      include: { role: true }
    });

    res.json({ success: true, user: updatedUser });
  } catch (err) {
    next(err);
  }
};

