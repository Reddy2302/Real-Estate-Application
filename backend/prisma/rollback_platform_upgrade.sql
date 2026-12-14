-- Reversible rollback script for migration 20261214083717_platform_upgrade
BEGIN;

-- Drop foreign keys and indexes introduced on existing tables
ALTER TABLE "Enquiry" DROP CONSTRAINT IF EXISTS "Enquiry_developerId_fkey";
ALTER TABLE "Enquiry" DROP CONSTRAINT IF EXISTS "Enquiry_projectId_fkey";
ALTER TABLE "Property" DROP CONSTRAINT IF EXISTS "Property_developerId_fkey";
ALTER TABLE "Property" DROP CONSTRAINT IF EXISTS "Property_projectId_fkey";

DROP INDEX IF EXISTS "Enquiry_developerId_createdAt_idx";
DROP INDEX IF EXISTS "Enquiry_projectId_createdAt_idx";
DROP INDEX IF EXISTS "Property_developerId_idx";
DROP INDEX IF EXISTS "Property_projectId_idx";
DROP INDEX IF EXISTS "Property_constructionStatus_idx";
DROP INDEX IF EXISTS "Property_reraNumber_idx";
DROP INDEX IF EXISTS "Property_viewCount_idx";
DROP INDEX IF EXISTS "Property_createdAt_idx";
DROP INDEX IF EXISTS "Property_updatedAt_idx";
DROP INDEX IF EXISTS "PropertyImage_propertyId_sortOrder_idx";
DROP INDEX IF EXISTS "User_role_suspended_deletedAt_idx";

-- Drop newly created tables in reverse dependency order
DROP TABLE IF EXISTS "SeoConfig";
DROP TABLE IF EXISTS "BlogPost";
DROP TABLE IF EXISTS "CmsBanner";
DROP TABLE IF EXISTS "Review";
DROP TABLE IF EXISTS "RecentlyViewedProperty";
DROP TABLE IF EXISTS "SavedSearch";
DROP TABLE IF EXISTS "ProjectImage";
DROP TABLE IF EXISTS "Project";
DROP TABLE IF EXISTS "DeveloperMetric";
DROP TABLE IF EXISTS "Developer";
DROP TABLE IF EXISTS "UserPermissionOverride";
DROP TABLE IF EXISTS "UserRoleAssignment";
DROP TABLE IF EXISTS "RolePermission";
DROP TABLE IF EXISTS "Permission";
DROP TABLE IF EXISTS "RoleDefinition";

-- Revert column additions on existing tables
ALTER TABLE "PropertyImage" DROP COLUMN IF EXISTS "caption";
ALTER TABLE "Property"
  DROP COLUMN IF EXISTS "constructionStatus",
  DROP COLUMN IF EXISTS "developerId",
  DROP COLUMN IF EXISTS "isNewProject",
  DROP COLUMN IF EXISTS "nearbyLandmarks",
  DROP COLUMN IF EXISTS "possessionDate",
  DROP COLUMN IF EXISTS "projectId",
  DROP COLUMN IF EXISTS "reraNumber",
  ALTER COLUMN "price" TYPE INTEGER USING ROUND("price")::INTEGER,
  ALTER COLUMN "monthlyRent" TYPE INTEGER USING ROUND("monthlyRent")::INTEGER,
  ALTER COLUMN "securityDeposit" TYPE INTEGER USING ROUND("securityDeposit")::INTEGER;

ALTER TABLE "Payment" ALTER COLUMN "amount" TYPE INTEGER USING ROUND("amount")::INTEGER;
ALTER TABLE "SubscriptionPlan" ALTER COLUMN "price" TYPE INTEGER USING ROUND("price")::INTEGER;
ALTER TABLE "Notification" DROP COLUMN IF EXISTS "linkUrl";
ALTER TABLE "Locality"
  DROP COLUMN IF EXISTS "landmarks",
  DROP COLUMN IF EXISTS "latitude",
  DROP COLUMN IF EXISTS "longitude",
  DROP COLUMN IF EXISTS "pinCode";

DELETE FROM "Enquiry" WHERE "propertyId" IS NULL;
ALTER TABLE "Enquiry"
  DROP COLUMN IF EXISTS "developerId",
  DROP COLUMN IF EXISTS "enquiryType",
  DROP COLUMN IF EXISTS "projectId",
  ALTER COLUMN "propertyId" SET NOT NULL;

ALTER TABLE "City"
  DROP COLUMN IF EXISTS "featured",
  DROP COLUMN IF EXISTS "imageUrl",
  DROP COLUMN IF EXISTS "latitude",
  DROP COLUMN IF EXISTS "longitude";
ALTER TABLE "Amenity" DROP COLUMN IF EXISTS "category";
ALTER TABLE "AgentProfile"
  DROP COLUMN IF EXISTS "bio",
  DROP COLUMN IF EXISTS "operatingCities",
  DROP COLUMN IF EXISTS "reraId",
  DROP COLUMN IF EXISTS "specializations";
ALTER TABLE "ActivityLog"
  DROP COLUMN IF EXISTS "ipAddress",
  DROP COLUMN IF EXISTS "userAgent";

DROP TYPE IF EXISTS "EnquiryType";
DROP TYPE IF EXISTS "ProjectType";
DROP TYPE IF EXISTS "ConstructionStatus";

COMMIT;
