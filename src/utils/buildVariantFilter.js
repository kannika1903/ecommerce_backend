// src/utils/buildVariantFilter.js
export const buildVariantFilter = (query) => {
  const where = { isActive: true };

  const normalize = (value) =>
    (Array.isArray(value) ? value : value.split(",")).map((v) => v.trim());

  const UPPERCASE_FIELDS = ["size"];

  const EXACT_FIELDS = [
    "color",
    "processorGen",
    "ram",
    "ramType",
    "storage",
    "screenSize",
    "weight",
    "networkType",
    "os",
    "batteryCapacity",
    "simType",
    "connectivity",
  "batteryLife",
  "noiseCancellation",
    "fabric",
    "pattern",
    "sleeveType",
    "language",
    "binding",
    "material",
    "volume",
    "skinType",
    "liter",
    "Dishwashersafe",
    "Style"
  ];

  [...UPPERCASE_FIELDS, ...EXACT_FIELDS].forEach((field) => {
    if (query[field]) {
      let values = normalize(query[field]);

      if (UPPERCASE_FIELDS.includes(field)) {
        values = values.map((v) => v.toUpperCase());
      }

      where[field] = { in: values };
    }
  });

  if (query.touchScreen !== undefined) {
    where.touchScreen = query.touchScreen === "true";
  }

  if (query.packOf) {
    where.packOf = Number(query.packOf);
  }

  if (query.minPrice || query.maxPrice) {
    where.price = {
      ...(query.minPrice && { gte: Number(query.minPrice) }),
      ...(query.maxPrice && { lte: Number(query.maxPrice) })
    };
  }

  if (query.inStock === "true") {
    where.stock = { gt: 0 };
  }

  return where;
};

// ✅ helper to detect real filters
export const hasRealVariantFilters = (variantWhere) => {
  const keys = Object.keys(variantWhere || {});
  return keys.filter((k) => k !== "isActive").length > 0;
};
