// src/controllers/wishlistcontroller.js
import prisma from "../config/prisma.js";

/**
 * Add product to wishlist
 */
export const addToWishlist = async (req, res) => {
  try {
    
    const userId = req.user.id;
    const { productId } = req.body;

    if (!productId)
      return res.status(400).json({ message: "productId is required" });

    const productIdNum = Number(productId);
    if (isNaN(productIdNum))
      return res.status(400).json({ message: "Invalid productId" });

    let wishlist = await prisma.wishlist.findUnique({ where: { userId } });
    if (!wishlist) {
      wishlist = await prisma.wishlist.create({ data: { userId } });
    }
    

    const product = await prisma.product.findUnique({
      where: { id: productIdNum },
    });
    if (!product)
      return res.status(404).json({ message: "Product not found" });

    const exists = await prisma.wishlistItem.findUnique({
      where: {
        wishlistId_productId: {
          wishlistId: wishlist.id,
          productId: productIdNum,
        },
      },
    });

    // ✅ KEY CHANGE HERE
    if (exists) {
      return res.json({ message: "Already in wishlist" });
    }

    await prisma.wishlistItem.create({
      data: {
        wishlistId: wishlist.id,
        productId: productIdNum,
      },
    });

    res.json({ message: "Added to wishlist" });
  } catch (err) {
    console.error("Add to wishlist error:", err);
    res.status(500).json({ message: "Internal Server Error" });
  }
};


/**
 * Get wishlist items
 */
export const getWishlist = async (req, res) => {
  try {
    const userId = req.user.id;

    const wishlist = await prisma.wishlist.findUnique({
      where: { userId },
      include: {
        items: {
          include: {
            product: {
              include: {
                variants: {
                  where: { isActive: true },
                  orderBy: { id: "asc" },
                },
              },
            },
          },
        },
      },
    });

    res.json(wishlist?.items || []);
  } catch (err) {
    console.error("Get wishlist error:", err);
    res.status(500).json({ message: "Internal Server Error" });
  }
};


/**
 * Remove product from wishlist
 */
export const removeFromWishlist = async (req, res) => {
  try {
    const userId = req.user.id;
    const { productId } = req.params;

    const productIdNum = Number(productId);
    if (isNaN(productIdNum)) return res.status(400).json({ message: "Invalid productId" });

    const wishlist = await prisma.wishlist.findUnique({ where: { userId } });
    if (!wishlist) return res.status(404).json({ message: "Wishlist not found" });

    await prisma.wishlistItem.delete({
      where: {
        wishlistId_productId: {
          wishlistId: wishlist.id,
          productId: productIdNum,
        },
      },
    });

    res.json({ message: "Removed from wishlist" });
  } catch (err) {
    console.error("Remove from wishlist error:", err);
    res.status(500).json({ message: "Internal Server Error" });
  }
};
