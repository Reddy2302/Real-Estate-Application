-- Reversible rollback script for 20261215064600_add_demo_property_fields
DROP INDEX IF EXISTS "Property_builtUpArea_plotArea_idx";
DROP INDEX IF EXISTS "Property_isDemoData_status_idx";

ALTER TABLE "PropertyImage" DROP COLUMN IF EXISTS "category";

ALTER TABLE "Property"
  DROP COLUMN IF EXISTS "facing",
  DROP COLUMN IF EXISTS "isDemoData",
  DROP COLUMN IF EXISTS "ownershipType",
  DROP COLUMN IF EXISTS "plotDimensions",
  DROP COLUMN IF EXISTS "propertyCategory",
  DROP COLUMN IF EXISTS "roadAccess",
  ALTER COLUMN "carpetArea" SET DATA TYPE DOUBLE PRECISION,
  ALTER COLUMN "builtUpArea" SET DATA TYPE DOUBLE PRECISION,
  ALTER COLUMN "plotArea" SET DATA TYPE DOUBLE PRECISION;
