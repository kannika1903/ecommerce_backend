// src/controllers/productVariantController.js
import prisma from "../config/prisma.js";
import { HttpException } from "../utils/httpexception.js";

/* ================= CREATE VARIANT ================= */
export const createVariant = async (req, res, next) => {
  try {
    const {
      productId,
      color,
      size,
      storage,
      ram,
      ramType,
      processorGen,
      screenSize,
      weight,
      touchScreen,
      networkType,
      os,
      batteryCapacity,
      simType,
      fabric,
      pattern,
      sleeveType,
      material,
      language,
      binding,
      packOf,
      volume,
      skinType,
      Dishwashersafe ,
      Style,  
      liter,
      price,
      stock,
      sku,
      connectivity,
      batteryLife,
      noiseCancellation,

      isActive
    } = req.body;

    if (!productId || price == null || stock == null) {
      throw new HttpException(400, "ProductId, price and stock are required");
    }

    // Check product exists
    const product = await prisma.product.findUnique({ where: { id: Number(productId) } });
    if (!product) throw new HttpException(404, "Product not found");

    // Create variant
    const variant = await prisma.productVariant.create({
      data: {
        productId: Number(productId),
        color: color || null,
        size: size || null,
        storage: storage || null,
        ram: ram || null,
        ramType: ramType || null,
        processorGen: processorGen || null,
        screenSize: screenSize || null,
        weight: weight || null,
        touchScreen: touchScreen ?? false,
        networkType: networkType || null,
        os: os || null,
        batteryCapacity: batteryCapacity || null,
        simType: simType || null,
        fabric: fabric || null,
        pattern: pattern || null,
        sleeveType: sleeveType || null,
        material: material || null,
        language: language || null,
        binding: binding || null,
        packOf: packOf || null,
        volume: volume || null,
        skinType: skinType || null,
        liter:liter || null,
        Dishwashersafe:Dishwashersafe || null ,
        Style:Style || null, 
        
        price: Number(price),
        stock: Number(stock),
        sku: sku || null,
        connectivity: connectivity || null,
        batteryLife: batteryLife || null,
        noiseCancellation: noiseCancellation || null,

        isActive: isActive ?? true
      }
    });

    res.status(201).json({ message: "Variant created successfully", variant });
  } catch (err) {
    next(err);
  }
};

/* ================= GET VARIANTS BY PRODUCT ================= */
/* ================= GET VARIANTS BY PRODUCT (UPDATED) ================= */
export const getVariantsByProduct = async (req, res, next) => {
  try {
    const productId = Number(req.params.productId);

    const variants = await prisma.productVariant.findMany({
      where: { productId },
      orderBy: { id: "desc" },
    });

    res.json(variants);
  } catch (err) {
    next(err);
  }
};

/* ================= UPDATE VARIANT ================= */
export const updateVariant = async (req, res, next) => {
  try {
    const variantId = Number(req.params.id);

    if (!variantId) {
      throw new HttpException(400, "Invalid variant id");
    }

    /* ================= CHECK VARIANT EXISTS ================= */
    const existingVariant = await prisma.productVariant.findUnique({
      where: { id: variantId }
    });

    if (!existingVariant) {
      throw new HttpException(404, "Variant not found");
    }

    /* ================= BUILD UPDATE DATA ================= */
    const data = {
      color: req.body.color,
      size: req.body.size,
      storage: req.body.storage,
      ram: req.body.ram,
      ramType: req.body.ramType,
      processorGen: req.body.processorGen,
      screenSize: req.body.screenSize,
      weight: req.body.weight,
      touchScreen:
        req.body.touchScreen !== undefined
          ? Boolean(req.body.touchScreen)
          : undefined,

      networkType: req.body.networkType,
      os: req.body.os,
      batteryCapacity: req.body.batteryCapacity,
      simType: req.body.simType,

      fabric: req.body.fabric,
      pattern: req.body.pattern,
      sleeveType: req.body.sleeveType,
      material: req.body.material,

      language: req.body.language,
      binding: req.body.binding,
      packOf:
        req.body.packOf !== undefined
          ? Number(req.body.packOf)
          : undefined,


      volume: req.body.volume,
      skinType: req.body.skinType,
      liter:req.body.liter,
      Dishwashersafe:req.body.Dishwashersafe,
      Style:req.body.Style,
        

      price:
        req.body.price !== undefined
          ? Number(req.body.price)
          : undefined,

      stock:
        req.body.stock !== undefined
          ? Number(req.body.stock)
          : undefined,

      sku: req.body.sku,
      connectivity: req.body.connectivity,
      batteryLife: req.body.batteryLife,
      noiseCancellation: req.body.noiseCancellation,

      isActive:
        req.body.isActive !== undefined
          ? Boolean(req.body.isActive)
          : undefined
    };

    /* ================= OPTIONAL PRODUCT CHANGE ================= */
    if (req.body.productId) {
      const targetProduct = await prisma.product.findUnique({
        where: { id: Number(req.body.productId) }
      });

      if (!targetProduct) {
        throw new HttpException(404, "Target product not found");
      }

      data.productId = Number(req.body.productId);
    }

    /* ================= REMOVE UNDEFINED FIELDS ================= */
    Object.keys(data).forEach(
      key => data[key] === undefined && delete data[key]
    );

    if (Object.keys(data).length === 0) {
      throw new HttpException(400, "No valid fields to update");
    }

    /* ================= UPDATE VARIANT ================= */
    const updatedVariant = await prisma.productVariant.update({
      where: { id: variantId },
      data
    });

    res.json({
      success: true,
      message: "Variant updated successfully",
      variant: updatedVariant
    });
  } catch (err) {
    next(err);
  }
}


/* ================= DELETE VARIANT ================= */
export const deleteVariant = async (req, res, next) => {
  try {
    const id = Number(req.params.id);

    await prisma.productVariant.delete({ where: { id } });

    res.json({ message: "Variant deleted successfully" });
  } catch (err) {
    next(err);
  }
};
