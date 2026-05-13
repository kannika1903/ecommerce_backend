// src/controllers/productcontroller.js


import prisma from "../config/prisma.js";
import { HttpException } from "../utils/httpexception.js";
import fs from "fs";
import path from "path";
import { CATEGORY_FILTERS } from "../config/categoryFilter.js";
import { buildVariantFilter } from "../utils/buildVariantFilter.js";

/* ================= HELPERS ================= */
const removeFileIfExists = (relativePath) => {
  if (!relativePath) return;

  const p = relativePath.startsWith("/") ? relativePath.slice(1) : relativePath;
  const filePath = path.join(process.cwd(), p);

  if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
};

const getAllChildCategoryIds = async (parentId) => {
  const children = await prisma.category.findMany({
    where: { parentId },
    select: { id: true },
  });

  let ids = children.map((c) => c.id);
  for (const child of children) {
    ids = ids.concat(await getAllChildCategoryIds(child.id));
  }
  return ids;
};

// ✅ helper: build full slug path
const getCategoryFullSlug = (cat) => {
  if (!cat) return "";

  const slugs = [];
  let current = cat;

  while (current) {
    slugs.unshift(current.slug);
    current = current.parent;
  }

  return slugs.join("/");
};

/* ================= CREATE PRODUCT ================= */
export const createProduct = async (req, res, next) => {
  try {
    const { name, description, brand, categoryId, sellerId } = req.body;

    if (!name || !categoryId)
      throw new HttpException(400, "Name and category are required");

    const category = await prisma.category.findUnique({
      where: { id: Number(categoryId) },
    });

    if (!category) throw new HttpException(400, "Invalid category");

    // seller logic
    let finalSellerId = null;
    if (req.user?.role === "Seller") finalSellerId = req.user.id;
    if (req.user?.role === "Admin" && sellerId) finalSellerId = sellerId;

    // ✅ MAIN IMAGE
    const mainImage = req.files?.image?.[0]
      ? `/uploads/${req.files.image[0].filename}`
      : null;

    // ✅ THUMBNAILS
    const thumbnails =
      req.files?.images?.length > 0
        ? req.files.images.map((f) => `/uploads/${f.filename}`)
        : [];

    // create product
    const product = await prisma.product.create({
      data: {
        name,
        description,
        brand,
        image: mainImage,
        avgRating: 0,
        numReviews: 0,
        category: { connect: { id: Number(categoryId) } },
        ...(finalSellerId && { seller: { connect: { id: finalSellerId } } }),
      },
    });

    // save thumbnails
    if (thumbnails.length > 0) {
      await prisma.productImage.createMany({
        data: thumbnails.map((url) => ({
          url,
          productId: product.id,
        })),
      });
    }

    // return product with images
    const fullProduct = await prisma.product.findUnique({
      where: { id: product.id },
      include: { images: true, variants: true, category: true },
    });

    res.status(201).json(fullProduct);
  } catch (err) {
    next(err);
  }
};

/* ================= GET PRODUCTS ================= */
export const getProducts = async (req, res, next) => {
  try {
    const { category, q, page = 1, limit = 100, sort = "latest" } = req.query;

    let categoryIds;
    if (category) {
      const cat = await prisma.category.findFirst({ where: { slug: category } });
      if (cat) {
        const childIds = await getAllChildCategoryIds(cat.id);
        categoryIds = [cat.id, ...childIds];
      }
    }

    const { brand, minRating, ...variantQuery } = req.query;

    const variantWhere = buildVariantFilter(variantQuery);
    const hasVariantFilters = Object.keys(variantWhere).length > 1;

    const productWhere = {};
    if (categoryIds) productWhere.categoryId = { in: categoryIds };

    if (brand) {
      productWhere.brand = {
        in: Array.isArray(brand) ? brand : brand.split(","),
      };
    }

    if (minRating) productWhere.avgRating = { gte: Number(minRating) };

    if (q) {
      productWhere.OR = [
        { name: { contains: q, mode: "insensitive" } },
        { description: { contains: q, mode: "insensitive" } },
      ];
    }

    // if variant filters exist, get product IDs
    if (hasVariantFilters) {
      const ids = await prisma.productVariant.findMany({
        where: { isActive: true, ...variantWhere },
        select: { productId: true },
        distinct: ["productId"],
      });

      if (!ids.length) return res.json({ products: [], total: 0 });

      productWhere.id = { in: ids.map((v) => v.productId) };
    }

    // only seller products when route is /products/seller
    if (
      req.user &&
      req.user.role === "Seller" &&
      req.originalUrl.includes("/products/seller")
    ) {
      productWhere.sellerId = req.user.id;
    }

    const products = await prisma.product.findMany({
      where: productWhere,
      include: {
        images: true, // ✅ thumbnails
        variants: { where: { isActive: true }, orderBy: { price: "asc" } },
        category: { include: { parent: { include: { parent: true } } } },
      },
      skip: (page - 1) * limit,
      take: Number(limit),
      orderBy:
        sort === "price_asc"
          ? { variants: { _min: { price: "asc" } } }
          : sort === "price_desc"
          ? { variants: { _max: { price: "desc" } } }
          : { createdAt: "desc" },
    });

    const total = await prisma.product.count({ where: productWhere });

    // force product.price = first active variant price
    const responseProducts = products.map((p) => {
      const firstVariant = p.variants?.length > 0 ? p.variants[0] : null;
      return { ...p, price: firstVariant ? firstVariant.price : 0 };
    });

    res.json({
      products: responseProducts,
      total,
      page: Number(page),
      limit: Number(limit),
    });
  } catch (err) {
    next(err);
  }
};

/* ================= GET PRODUCTS BY CATEGORY ================= */
export const getProductsByCategory = async (req, res, next) => {
  try {
    const slug = req.params.name.toLowerCase();
    const { q, page = 1, limit = 100, sort = "latest" } = req.query;

    const category = await prisma.category.findFirst({ where: { slug } });
    if (!category)
      return res.json({ category: null, products: [], total: 0, filters: {} });

    const childIds = await getAllChildCategoryIds(category.id);
    const categoryIds = [category.id, ...childIds];

    const { brand, minRating, ...variantQuery } = req.query;
    const variantWhere = buildVariantFilter(variantQuery);
    const hasVariantFilters = Object.keys(variantWhere).length > 0;

    const productWhere = {
      categoryId: { in: categoryIds },
      ...(brand && {
        brand: Array.isArray(brand) ? { in: brand } : { in: brand.split(",") },
      }),
      ...(minRating && { avgRating: { gte: Number(minRating) } }),
      ...(q && {
        OR: [
          { name: { contains: q, mode: "insensitive" } },
          { description: { contains: q, mode: "insensitive" } },
        ],
      }),
    };

    if (hasVariantFilters) {
      const ids = await prisma.productVariant.findMany({
        where: { isActive: true, ...variantWhere },
        select: { productId: true },
        distinct: ["productId"],
      });

      if (!ids.length)
        return res.json({ category, products: [], total: 0, filters: {} });

      productWhere.id = { in: ids.map((v) => v.productId) };
    }

    const products = await prisma.product.findMany({
      where: productWhere,
      include: {
        images: true, // ✅ thumbnails
        variants: {
          where: { isActive: true, ...variantWhere },
          orderBy: { price: "asc" },
        },
        category: { include: { parent: { include: { parent: true } } } },
      },
      skip: (page - 1) * limit,
      take: Number(limit),
      orderBy:
        sort === "price_asc"
          ? { variants: { _min: { price: "asc" } } }
          : sort === "price_desc"
          ? { variants: { _max: { price: "desc" } } }
          : { createdAt: "desc" },
    });

    const total = await prisma.product.count({ where: productWhere });

    // filters generation
    const filterKey =
      CATEGORY_FILTERS[slug] ||
      Object.keys(CATEGORY_FILTERS).find((k) => slug.includes(k));

    const variantData = await prisma.productVariant.findMany({
      where: { product: { categoryId: { in: categoryIds } }, isActive: true },
    });

    const productData = await prisma.product.findMany({
      where: { categoryId: { in: categoryIds } },
      select: { brand: true },
    });

    const filters = {};
    CATEGORY_FILTERS[filterKey]?.forEach((attr) => {
      if (attr === "price") {
        filters.price = {
          min: Math.min(...variantData.map((v) => v.price || 0)),
          max: Math.max(...variantData.map((v) => v.price || 0)),
        };
      } else if (attr === "brand") {
        filters.brand = [...new Set(productData.map((p) => p.brand).filter(Boolean))];
      } else if (attr === "rating") {
        filters.rating = [1, 2, 3, 4, 5];
      } else {
        filters[attr] = [
          ...new Set(variantData.map((v) => v[attr]).filter(Boolean)),
        ];
      }
    });

    const responseProducts = products.map((p) => {
      const firstVariant = p.variants?.length > 0 ? p.variants[0] : null;
      return { ...p, price: firstVariant ? firstVariant.price : 0 };
    });

    res.json({
      category,
      products: responseProducts,
      total,
      filters,
      filterKey,
      page: Number(page),
      limit: Number(limit),
    });
  } catch (err) {
    next(err);
  }
};

/* ================= GET PRODUCT BY ID ================= */
export const getProductById = async (req, res, next) => {
  try {
    const id = Number(req.params.id);

    const product = await prisma.product.findUnique({
      where: { id },
      include: {
        images: true, // ✅ thumbnails
        videos: true,  
        variants: true,
        category: {
          include: {
            parent: { include: { parent: true } },
          },
        },
        seller: { select: { id: true, name: true } },
      },
    });

    if (!product) throw new HttpException(404, "Product not found");

    const fullSlug = getCategoryFullSlug(product.category);

    res.json({
      ...product,
      category: {
        ...product.category,
        fullSlug,
      },
    });
  } catch (err) {
    next(err);
  }
};

/* ================= SEARCH PRODUCTS ================= */
export const searchProducts = async (req, res) => {
  try {
    const qRaw = req.query.q || req.query.search || "";
    const q = qRaw.trim();

    const { brand, minRating, minPrice, maxPrice, inStock, ...variantQuery } =
      req.query;

    const variantWhere = buildVariantFilter(variantQuery);

    const productWhere = {
      OR: [
        { name: { contains: q, mode: "insensitive" } },
        { description: { contains: q, mode: "insensitive" } },
        { brand: { contains: q, mode: "insensitive" } },
      ],
    };

    if (brand) {
      productWhere.brand = {
        in: Array.isArray(brand) ? brand : brand.split(","),
      };
    }

    if (minRating) {
      productWhere.avgRating = { gte: Number(minRating) };
    }

    const finalVariantWhere = { isActive: true, ...variantWhere };

    if (minPrice || maxPrice) {
      finalVariantWhere.price = {};
      if (minPrice) finalVariantWhere.price.gte = Number(minPrice);
      if (maxPrice) finalVariantWhere.price.lte = Number(maxPrice);
    }

    if (inStock === "true") {
      finalVariantWhere.stock = { gt: 0 };
    }

    const hasVariantFilters = Object.keys(finalVariantWhere).length > 1;

    if (hasVariantFilters) {
      const ids = await prisma.productVariant.findMany({
        where: finalVariantWhere,
        select: { productId: true },
        distinct: ["productId"],
      });

      if (!ids.length) return res.json({ products: [], related: [] });

      productWhere.id = { in: ids.map((v) => v.productId) };
    }

    const products = await prisma.product.findMany({
      where: productWhere,
      include: {
        images: true, // ✅ thumbnails
        variants: {
          where: finalVariantWhere,
          orderBy: { price: "asc" },
        },
        category: {
          include: {
            parent: { include: { parent: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    });

    if (!products || products.length === 0) {
      return res.json({ products: [], related: [] });
    }

    const responseProducts = products.map((p) => {
      const firstVariant = p.variants?.length > 0 ? p.variants[0] : null;
      return { ...p, price: firstVariant ? firstVariant.price : 0 };
    });

    // related
    let related = [];
    if (products.length > 0) {
      related = await prisma.product.findMany({
        where: {
          categoryId: products[0].categoryId,
          NOT: { id: products[0].id },
        },
        take: 6,
        include: {
          images: true, // ✅ thumbnails
          variants: {
            where: { isActive: true },
            orderBy: { price: "asc" },
          },
          category: true,
        },
      });

      related = related.map((p) => {
        const firstVariant = p.variants?.length > 0 ? p.variants[0] : null;
        return { ...p, price: firstVariant ? firstVariant.price : 0 };
      });
    }

    res.json({
      products: responseProducts,
      related,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

/* ================= UPDATE PRODUCT ================= */
export const updateProduct = async (req, res, next) => {
  try {
    const id = Number(req.params.id);

    const product = await prisma.product.findUnique({
      where: { id },
      include: { images: true },
    });

    if (!product) throw new HttpException(404, "Product not found");

    // seller permission
    if (req.user?.role === "Seller" && product.sellerId !== req.user.id) {
      throw new HttpException(403, "Not allowed");
    }

    const data = { ...req.body };

    if (data.categoryId) data.categoryId = Number(data.categoryId);

    Object.keys(data).forEach((key) => {
      if (data[key] === undefined) delete data[key];
    });

    // ✅ update main image
    if (req.files?.image?.[0]) {
      removeFileIfExists(product.image);
      data.image = `/uploads/${req.files.image[0].filename}`;
    }

    const updated = await prisma.product.update({
      where: { id },
      data,
    });

    // ✅ add new thumbnails (do not delete old)
    if (req.files?.images?.length > 0) {
      const thumbnails = req.files.images.map((f) => ({
        url: `/uploads/${f.filename}`,
        productId: id,
      }));

      await prisma.productImage.createMany({
        data: thumbnails,
      });
    }

    // return updated product with images
    const fullProduct = await prisma.product.findUnique({
      where: { id },
      include: {
        images: true,
        variants: true,
        category: true,
      },
    });

    res.json(fullProduct);
  } catch (err) {
    next(err);
  }
};

/* ================= DELETE PRODUCT ================= */
export const deleteProduct = async (req, res, next) => {
  try {
    const id = Number(req.params.id);

    const product = await prisma.product.findUnique({
      where: { id },
      include: { images: true },
    });

    if (!product) throw new HttpException(404, "Product not found");

    if (req.user?.role === "Seller" && product.sellerId !== req.user.id) {
      throw new HttpException(403, "Not allowed");
    }

    // delete variants
    await prisma.productVariant.deleteMany({ where: { productId: id } });

    // delete thumbnails DB
    await prisma.productImage.deleteMany({ where: { productId: id } });

    // delete product
    await prisma.product.delete({ where: { id } });

    // delete main image file
    removeFileIfExists(product.image);

    // delete thumbnails files
    if (product.images?.length > 0) {
      product.images.forEach((img) => removeFileIfExists(img.url));
    }

    res.json({ success: true });
  } catch (err) {
    next(err);
  }
};
