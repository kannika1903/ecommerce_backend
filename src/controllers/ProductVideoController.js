import prisma from "../config/prisma.js";
import { HttpException } from "../utils/httpexception.js";

const ensureCanManageProductVideos = (product, user) => {
  if (!user) throw new HttpException(401, "Unauthorized");
  if (user.role === "Admin") return;
  if (user.role === "Seller" && product.sellerId === user.id) return;

  throw new HttpException(403, "Not allowed to manage videos for this product");
};

/* ===============================
  Convert Shorts URL to Embed
================================ */
const convertYoutubeUrlToEmbed = (url) => {
  if (!url) return null;

  // shorts format
  if (url.includes("youtube.com/shorts/")) {
    const id = url.split("youtube.com/shorts/")[1].split("?")[0];
    return `https://www.youtube.com/embed/${id}`;
  }

  // normal watch format
  if (url.includes("youtube.com/watch?v=")) {
    const id = url.split("v=")[1].split("&")[0];
    return `https://www.youtube.com/embed/${id}`;
  }

  // already embed
  if (url.includes("youtube.com/embed/")) {
    return url;
  }

  return url;
};

/* ===============================
  ADD VIDEO URL
================================ */
export const addProductVideo = async (req, res, next) => {
  try {
    const productId = Number(req.params.productId);
    const { url, thumbUrl } = req.body;

    if (!productId) throw new HttpException(400, "ProductId is required");
    if (!url) throw new HttpException(400, "Video url is required");

    const product = await prisma.product.findUnique({
      where: { id: productId },
    });

    if (!product) throw new HttpException(404, "Product not found");
    ensureCanManageProductVideos(product, req.user);

    const embedUrl = convertYoutubeUrlToEmbed(url);

    const video = await prisma.productVideo.create({
      data: {
        url: embedUrl,
        thumbUrl: thumbUrl || null,
        productId,
      },
    });

    res.status(201).json(video);
  } catch (err) {
    next(err);
  }
};


export const uploadProductVideoFile = async (req, res, next) => {
    try {
      const productId = Number(req.params.productId);
  
      if (!productId) throw new HttpException(400, "ProductId is required");
  
      const product = await prisma.product.findUnique({
        where: { id: productId },
      });
  
      if (!product) throw new HttpException(404, "Product not found");
      ensureCanManageProductVideos(product, req.user);
  
      if (!req.file) throw new HttpException(400, "Video file is required");
  
      // ✅ Save file path in DB
      const videoUrl = `/uploads/videos/${req.file.filename}`;
  
      const video = await prisma.productVideo.create({
        data: {
          url: videoUrl,
          thumbUrl: null,
          productId,
        },
      });
  
      res.status(201).json(video);
    } catch (err) {
      next(err);
    }
  };
  

/* ===============================
  DELETE SINGLE VIDEO
================================ */
export const deleteProductVideo = async (req, res, next) => {
  try {
    const videoId = Number(req.params.videoId);

    const video = await prisma.productVideo.findUnique({
      where: { id: videoId },
      include: { product: true },
    });

    if (!video) throw new HttpException(404, "Video not found");
    ensureCanManageProductVideos(video.product, req.user);

    await prisma.productVideo.delete({
      where: { id: videoId },
    });

    res.json({ success: true, message: "Video deleted ✅" });
  } catch (err) {
    next(err);
  }
};

/* ===============================
  GET VIDEOS OF PRODUCT
================================ */
export const getProductVideos = async (req, res, next) => {
  try {
    const productId = Number(req.params.productId);

    const videos = await prisma.productVideo.findMany({
      where: { productId },
      orderBy: { createdAt: "desc" },
    });

    res.json(videos);
  } catch (err) {
    next(err);
  }
};
