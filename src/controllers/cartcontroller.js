// src/controllers/cartController.js
import prisma from "../config/prisma.js";
import { HttpException } from "../utils/httpexception.js";

/* =====================================================
   🛒 ADD PRODUCT VARIANT TO CART
===================================================== */
export const addToCart = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const { variantId, quantity } = req.body;

    if (!variantId || !quantity || quantity <= 0) {
      throw new HttpException(400, "Variant ID and quantity are required");
    }

    const variant = await prisma.productVariant.findUnique({
      where: { id: Number(variantId) },
      include: { product: true },
    });

    if (!variant) {
      throw new HttpException(404, "Product variant not found");
    }

    if (quantity > variant.stock) {
      throw new HttpException(400, "Not enough stock available");
    }

    // Find or create cart
    let cart = await prisma.cart.findUnique({
      where: { userId },
    });

    if (!cart) {
      cart = await prisma.cart.create({
        data: { userId },
      });
    }

    // Check existing cart item
    const existingItem = await prisma.cartItem.findFirst({
      where: {
        cartId: cart.id,
        variantId: variant.id,
      },
    });

    if (existingItem) {
      const newQty = existingItem.quantity + quantity;

      if (newQty > variant.stock) {
        throw new HttpException(400, "Stock limit exceeded");
      }

      await prisma.cartItem.update({
        where: { id: existingItem.id },
        data: { quantity: newQty },
      });
    } else {
      await prisma.cartItem.create({
        data: {
          cartId: cart.id,
          variantId: variant.id,
          quantity,
        },
      });
    }

    const updatedCart = await prisma.cart.findUnique({
      where: { userId },
      include: {
        cartItems: {
          include: {
            variant: {
              include: { product: true },
            },
          },
        },
      },
    });

    res.status(200).json({ success: true, cart: updatedCart });
  } catch (error) {
    next(error);
  }
};

/* =====================================================
   📦 GET USER CART
===================================================== */
export const getCart = async (req, res, next) => {
  try {
    const userId = req.user.id;

    let cart = await prisma.cart.findUnique({
      where: { userId },
      include: {
        cartItems: {
          include: {
            variant: {
              include: { product: true },
            },
          },
        },
      },
    });

    if (!cart) {
      cart = await prisma.cart.create({
        data: { userId },
        include: {
          cartItems: {
            include: {
              variant: {
                include: { product: true },
              },
            },
          },
        },
      });
    }

    res.status(200).json({ success: true, cart });
  } catch (error) {
    next(error);
  }
};

/* =====================================================
   🔄 UPDATE CART ITEM QUANTITY
===================================================== */
export const updateCart = async (req, res, next) => {
  try {
    const cartItemId = Number(req.params.id);
    const { quantity } = req.body;
    const userId = req.user.id;

    if (!quantity || quantity < 1) {
      throw new HttpException(400, "Quantity must be at least 1");
    }

    // Get cart item + ownership
    const cartItem = await prisma.cartItem.findUnique({
      where: { id: cartItemId },
      include: {
        cart: true,
        variant: true,
      },
    });

    if (!cartItem || cartItem.cart.userId !== userId) {
      throw new HttpException(403, "Unauthorized cart item access");
    }

    // Stock validation
    if (quantity > cartItem.variant.stock) {
      throw new HttpException(400, "Not enough stock available");
    }

    // Update quantity
    await prisma.cartItem.update({
      where: { id: cartItemId },
      data: { quantity },
    });

    // Return updated cart
    const updatedCart = await prisma.cart.findUnique({
      where: { userId },
      include: {
        cartItems: {
          include: {
            variant: {
              include: { product: true },
            },
          },
        },
      },
    });

    res.status(200).json({ success: true, cart: updatedCart });
  } catch (error) {
    next(error);
  }
};

/* =====================================================
   ❌ REMOVE CART ITEM (SECURE)
===================================================== */
export const removeCartItem = async (req, res, next) => {
  try {
    const cartItemId = Number(req.params.id);
    const userId = req.user.id;

    const cartItem = await prisma.cartItem.findUnique({
      where: { id: cartItemId },
      include: { cart: true },
    });

    if (!cartItem || cartItem.cart.userId !== userId) {
      throw new HttpException(403, "Unauthorized cart item access");
    }

    await prisma.cartItem.delete({
      where: { id: cartItemId },
    });

    const cart = await prisma.cart.findUnique({
      where: { userId },
      include: {
        cartItems: {
          include: {
            variant: {
              include: { product: true },
            },
          },
        },
      },
    });

    res.status(200).json({ success: true, cart });
  } catch (error) {
    next(error);
  }
};



