import prisma from "../config/prisma.js";
import { HttpException } from "../utils/httpexception.js";

/* =====================================
   🔹 Helper: Slug Generator
===================================== */
const generateSlug = (name) =>
  name.toLowerCase().trim().replace(/\s+/g, "-");

/* =====================================
   📌 CREATE CATEGORY / SUBCATEGORY
   (Admin Only)
===================================== */
export const createCategory = async (req, res, next) => {
  try {
    const { name, parentId } = req.body;

    if (!name) throw new HttpException(400, "Category name is required");

    const slug = generateSlug(name);

    const exists = await prisma.category.findFirst({
      where: {
        slug,
        parentId: parentId ? Number(parentId) : null
      }
    });

    if (exists)
      throw new HttpException(
        400,
        "Category already exists under this parent"
      );

    if (parentId) {
      const parent = await prisma.category.findUnique({
        where: { id: Number(parentId) }
      });
      if (!parent) throw new HttpException(404, "Parent category not found");
    }

    const category = await prisma.category.create({
      data: {
        name,
        slug,
        parentId: parentId ? Number(parentId) : null
      }
    });

    res.status(201).json({
      success: true,
      message: parentId
        ? "Subcategory created successfully"
        : "Category created successfully",
      category
    });
  } catch (error) {
    next(error);
  }
};

/* =====================================
   📌 GET ALL CATEGORIES (TREE)
   (Public – Flipkart style)
===================================== */
export const getCategories = async (req, res, next) => {
  try {
    const buildTree = async (parentId = null) => {
      const categories = await prisma.category.findMany({
        where: { parentId },
        orderBy: { name: "asc" }
      });

      for (const category of categories) {
        category.children = await buildTree(category.id);
      }

      return categories;
    };

    const categories = await buildTree(null);

    res.json({ success: true, categories });
  } catch (error) {
    next(error);
  }
};


/* =====================================
   📌 GET CATEGORY BY ID
   (Products + Subcategories)
===================================== */
export const getCategoryById = async (req, res, next) => {
  try {
    const id = Number(req.params.id);

    const category = await prisma.category.findUnique({
      where: { id },
      include: {
        parent: true,
        children: true,
        products: true
      }
    });

    if (!category)
      throw new HttpException(404, "Category not found");

    res.json({ success: true, category });
  } catch (error) {
    next(error);
  }
};



/* =====================================
   📌 GET CATEGORY BY SLUG PATH
   /electronics/laptop/gaming-laptop
===================================== */
export const getCategoryByPath = async (req, res, next) => {
  try {
    const slugPath = req.query.slug;
    if (!slugPath) {
      throw new HttpException(400, "Category path is required");
    }

    const slugs = slugPath.split("/");

    let parent = null;
    let category = null;

    for (const slug of slugs) {
      category = await prisma.category.findFirst({
        where: {
          slug,
          parentId: parent ? parent.id : null,
        },
      });

      if (!category) {
        throw new HttpException(404, "Category not found");
      }

      parent = category;
    }

    const fullCategory = await prisma.category.findUnique({
      where: { id: category.id },
      include: {
        products: true,
        parent: true,
      },
    });

    res.json({ success: true, category: fullCategory });
  } catch (error) {
    next(error);
  }
};



/* =====================================
   📌 UPDATE CATEGORY / SUBCATEGORY
   (Admin Only)
===================================== */
export const updateCategory = async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const { name, slug, parentId } = req.body; // ✅ read slug

    const category = await prisma.category.findUnique({ where: { id } });
    if (!category) throw new HttpException(404, "Category not found");

    const updated = await prisma.category.update({
      where: { id },
      data: {
        name: name ?? category.name,

        // ✅ slug priority:
        // 1. request body slug
        // 2. generated from name
        // 3. existing slug
        slug: slug ?? (name ? generateSlug(name) : category.slug),

        parentId: parentId !== undefined ? parentId : category.parentId
      }
    });

    res.json({
      success: true,
      message: "Category updated successfully",
      category: updated
    });
  } catch (error) {
    next(error);
  }
};


/* =====================================
   📌 DELETE CATEGORY
   (Admin Only)
===================================== */
export const deleteCategory = async (req, res, next) => {
  try {
    const id = Number(req.params.id);

    const category = await prisma.category.findUnique({
      where: { id },
      include: { children: true }
    });

    if (!category)
      throw new HttpException(404, "Category not found");

    if (category.children.length > 0)
      throw new HttpException(400, "Delete subcategories first");

    await prisma.category.delete({ where: { id } });

    res.json({
      success: true,
      message: "Category deleted successfully"
    });
  } catch (error) {
    next(error);
  }
};
