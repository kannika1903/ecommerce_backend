/*
  Warnings:

  - You are about to drop the column `brand` on the `Product` table. All the data in the column will be lost.
  - You are about to drop the column `color` on the `Product` table. All the data in the column will be lost.
  - You are about to drop the column `size` on the `Product` table. All the data in the column will be lost.

*/
-- DropIndex
DROP INDEX "Product_avgRating_idx";

-- DropIndex
DROP INDEX "Product_brand_idx";

-- DropIndex
DROP INDEX "Product_categoryId_idx";

-- DropIndex
DROP INDEX "Product_color_idx";

-- DropIndex
DROP INDEX "Product_price_idx";

-- DropIndex
DROP INDEX "Product_size_idx";

-- AlterTable
ALTER TABLE "Product" DROP COLUMN "brand",
DROP COLUMN "color",
DROP COLUMN "size";
