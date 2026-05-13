import prisma from "../config/prisma.js";
import { verifyJwt } from "../utils/jwt.js";
import { HttpException } from "../utils/httpexception.js";

export const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader?.startsWith("Bearer ")) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    const token = authHeader.substring(7);
    const payload = verifyJwt(token);

    // fetch user + role
    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
      include: { role: true }
    });

    if (!user) {
      return res.status(401).json({ error: "Unauthorized user" });
    }

    if (!user.role) {
      return res.status(400).json({ error: "User has no role assigned" });
    }

    req.user = {
      id: user.id,
      email: user.email,
      role: user.role.name, // 👈 IMPORTANT (Admin, Seller, Customer)
    };

    next();

  } catch (err) {
    return res.status(401).json({ error: "Invalid token" });
  }
};
