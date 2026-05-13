/*
  Warnings:

  - You are about to drop the column `format` on the `ProductVariant` table. All the data in the column will be lost.
  - You are about to drop the column `volume` on the `ProductVariant` table. All the data in the column will be lost.

*/
-- DropIndex
DROP INDEX "ProductVariant_productId_color_size_storage_ram_material_fo_key";

-- AlterTable
ALTER TABLE "ProductVariant" DROP COLUMN "format",
DROP COLUMN "volume",
ADD COLUMN     "batteryCapacity" TEXT,
ADD COLUMN     "binding" TEXT,
ADD COLUMN     "fabric" TEXT,
ADD COLUMN     "language" TEXT,
ADD COLUMN     "networkType" TEXT,
ADD COLUMN     "os" TEXT,
ADD COLUMN     "packOf" INTEGER,
ADD COLUMN     "pattern" TEXT,
ADD COLUMN     "processorGen" TEXT,
ADD COLUMN     "ramType" TEXT,
ADD COLUMN     "screenSize" TEXT,
ADD COLUMN     "simType" TEXT,
ADD COLUMN     "sleeveType" TEXT,
ADD COLUMN     "touchScreen" BOOLEAN,
ADD COLUMN     "weight" TEXT;
