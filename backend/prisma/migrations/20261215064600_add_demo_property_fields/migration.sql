-- AlterEnum
ALTER TYPE "ConstructionStatus" ADD VALUE 'AVAILABLE_FOR_PURCHASE';

-- AlterTable
ALTER TABLE "Property" ADD COLUMN     "facing" TEXT,
ADD COLUMN     "isDemoData" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "ownershipType" TEXT,
ADD COLUMN     "plotDimensions" TEXT,
ADD COLUMN     "propertyCategory" TEXT,
ADD COLUMN     "roadAccess" TEXT,
ALTER COLUMN "carpetArea" SET DATA TYPE DECIMAL(12,2),
ALTER COLUMN "builtUpArea" SET DATA TYPE DECIMAL(12,2),
ALTER COLUMN "plotArea" SET DATA TYPE DECIMAL(12,2);

-- AlterTable
ALTER TABLE "PropertyImage" ADD COLUMN     "category" TEXT NOT NULL DEFAULT 'MAIN';

-- CreateIndex
CREATE INDEX "Property_isDemoData_status_idx" ON "Property"("isDemoData", "status");

-- CreateIndex
CREATE INDEX "Property_builtUpArea_plotArea_idx" ON "Property"("builtUpArea", "plotArea");
