import prisma from "../config/prisma.js";
import { HttpException } from "../utils/httpexception.js";

export const createReview = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const productId = Number(req.params.productId);
    const { rating, comment } = req.body;

    // 1️⃣ Validate rating
    if (!rating || rating < 1 || rating > 5) {
      throw new HttpException(400, "Rating must be between 1 and 5");
    }

    // 2️⃣ Check if product exists
    const product = await prisma.product.findUnique({
      where: { id: productId },
    });

    if (!product) {
      throw new HttpException(404, "Product not found");
    }

    // 3️⃣ Check if user purchased the product (DELIVERED order only)
    const purchased = await prisma.orderItem.findFirst({
      where: {
        variant: {
          productId: productId, // ✅ Correct relation filter
        },
        order: {
          userId: userId,
          status: "DELIVERED",
        },
      },
    });

    if (!purchased) {
      throw new HttpException(
        403,
        "You can review only after purchasing and receiving this product"
      );
    }

    // 4️⃣ Check if user already reviewed
    const existingReview = await prisma.review.findFirst({
      where: { productId, userId },
    });

    if (existingReview) {
      throw new HttpException(400, "You already reviewed this product");
    }

    // 5️⃣ Create review
    const review = await prisma.review.create({
      data: {
        rating,
        comment,
        productId,
        userId,
      },
    });

    // 6️⃣ Recalculate product rating and numReviews
    const allReviews = await prisma.review.findMany({
      where: { productId },
    });

    const numReviews = allReviews.length;
    const avgRating =
      allReviews.reduce((sum, r) => sum + r.rating, 0) / numReviews;

    await prisma.product.update({
      where: { id: productId },
      data: { numReviews, avgRating },
    });

    // ✅ Response
    res.json({
      success: true,
      message: "Review added successfully",
      review,
    });
  } catch (error) {
    next(error);
  }
};

export const getProductReviews = async (req, res, next) => {
  try {
    const productId = Number(req.params.productId);

    const reviews = await prisma.review.findMany({
      where: { productId },
      include: {
        user: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    res.json({ success: true, reviews });
  } catch (error) {
    next(error);
  }
};



export const getMyReviews = async (req, res) => {
  const userId = req.user.id; // logged-in customer

  const reviews = await prisma.review.findMany({
    where: { userId },
    include: {
      product: {
        select: { id: true, name: true, image: true }
      }
    }
  });

  res.json({ reviews });
};



// UPDATE REVIEW
export const updateReview = async (req, res, next) => {
  try {
    const userId = req.user.id; // Logged-in user
    const reviewId = Number(req.params.reviewId);
    const { rating, comment } = req.body;

    // 1️⃣ Find review
    const review = await prisma.review.findUnique({
      where: { id: reviewId },
    });

    if (!review) {
      return res.status(404).json({ success: false, message: "Review not found" });
    }

    // 2️⃣ Check ownership
    if (review.userId !== userId) {
      return res.status(403).json({ success: false, message: "You can only edit your own review" });
    }

    // 3️⃣ Validate input
    if (rating && (rating < 1 || rating > 5)) {
      return res.status(400).json({ success: false, message: "Rating must be between 1 and 5" });
    }

    // 4️⃣ Update review
    const updatedReview = await prisma.review.update({
      where: { id: reviewId },
      data: { rating, comment },
    });

    res.json({ success: true, message: "Review updated successfully", review: updatedReview });
  } catch (err) {
    next(err);
  }
};


export const deleteReview = async (req, res, next) => {
  try {
    const userId = req.user.id; // get from token
    const reviewId = Number(req.params.reviewId);

    // Find the review
    const review = await prisma.review.findUnique({ where: { id: reviewId } });
    if (!review) {
      return res.status(404).json({ success: false, message: "Review not found" });
    }

    if (review.userId !== userId) {
      return res.status(403).json({ success: false, message: "You can only delete your own review" });
    }

    // Delete the review
    await prisma.review.delete({ where: { id: reviewId } });

    // Update product stats: numReviews & avgRating
    const productId = review.productId;

    const remainingReviews = await prisma.review.findMany({
      where: { productId }
    });

    const numReviews = remainingReviews.length;
    const avgRating =
      numReviews > 0
        ? remainingReviews.reduce((sum, r) => sum + r.rating, 0) / numReviews
        : 0;

    await prisma.product.update({
      where: { id: productId },
      data: {
        numReviews,
        avgRating
      }
    });

    res.json({
      success: true,
      message: "Review deleted successfully",
      numReviews,
      avgRating
    });
  } catch (err) {
    next(err);
  }
};
