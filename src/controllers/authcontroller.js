import prisma from "../config/prisma.js";
import bcrypt from "bcryptjs";
import { signJwt } from "../utils/jwt.js";
import { HttpException } from "../utils/httpexception.js";

//
// =================== REGISTER ===================
//
export const register = async (req, res, next) => {
  try {
    const { name, email, password, roleName = "Customer" } = req.body;
    if (!name || !email || !password)
      throw new HttpException(400, "Missing fields");

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) throw new HttpException(400, "Email already in use");

    const role = await prisma.role.findUnique({ where: { name: roleName } });

    const hashed = await bcrypt.hash(password, 10);

    const user = await prisma.user.create({
      data: {
        name,
        email,
        password: hashed,
        roleId: role?.id,
      },
    });

    // ⭐ FIXED: ADD ROLE INSIDE JWT
    const token = signJwt({
      userId: user.id,
      role: role?.name || "Customer"
    });

    res.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: role?.name || "Customer",
      },
      token,
    });
  } catch (err) {
    next(err);
  }
};

//
// =================== LOGIN ===================
//
export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password)
      throw new HttpException(400, "Missing fields");

    const user = await prisma.user.findUnique({
      where: { email },
      include: { role: true },
    });

    if (!user) throw new HttpException(401, "Invalid credentials");

    const ok = await bcrypt.compare(password, user.password);
    if (!ok) throw new HttpException(401, "Invalid credentials");

    if (user.status === "BLOCKED") {
      throw new HttpException(
        403,
        "Your account has been blocked by admin"
      );
    }
    

    // ⭐ FIXED: ADD ROLE INSIDE JWT
    const token = signJwt({
      userId: user.id,
      role: user.role?.name || "Customer"
    });

    res.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role?.name || "Customer",
      },
      token,
    });
  } catch (err) {
    next(err);
  }
};
