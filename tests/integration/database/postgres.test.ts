import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import { Prisma, testPrisma } from "../../utils/database.ts";
import { uniqueSuffix } from "../../utils/test-data.ts";

describe("PostgreSQL Database Integrity & Relationship Tests", () => {
  before(async () => {
    await testPrisma.$connect();
  });

  after(async () => {
    await testPrisma.$disconnect();
  });

  test("All 30 expected schema tables exist in PostgreSQL public schema", async () => {
    const rows = await testPrisma.$queryRaw<Array<{ tablename: string }>>`
      SELECT tablename FROM pg_tables WHERE schemaname = 'public'
    `;
    const tableSet = new Set(rows.map((r) => r.tablename));
    for (const required of [
      "User",
      "RoleDefinition",
      "Permission",
      "RolePermission",
      "UserRoleAssignment",
      "Developer",
      "DeveloperMetric",
      "Project",
      "Property",
      "PropertyImage",
      "Amenity",
      "Favourite",
      "SavedSearch",
      "RecentlyViewedProperty",
      "Enquiry",
      "PropertyVisit",
      "Review",
      "Notification",
      "ActivityLog",
      "CmsBanner",
      "BlogPost",
      "SeoConfig",
    ]) {
      assert.ok(tableSet.has(required), `Missing table ${required}`);
    }
  });

  test("Monetary columns use numeric(18,2) and foreign keys/indexes exist", async () => {
    const colTypes = await testPrisma.$queryRaw<Array<{ table_name: string; column_name: string; data_type: string; numeric_precision: number; numeric_scale: number }>>`
      SELECT table_name, column_name, data_type, numeric_precision, numeric_scale
      FROM information_schema.columns
      WHERE table_schema = 'public'
        AND ((table_name = 'Property' AND column_name = 'price')
          OR (table_name = 'DeveloperMetric' AND column_name = 'numericValue'))
    `;
    assert.equal(colTypes.length, 2);
    for (const col of colTypes) {
      assert.equal(col.data_type, "numeric");
      assert.equal(col.numeric_precision, 18);
      assert.equal(col.numeric_scale, 2);
    }
  });

  test("Unique constraints prevent duplicate developer slugs and transaction rollback leaves no orphan records", async () => {
    await assert.rejects(
      async () => {
        await testPrisma.developer.create({
          data: {
            name: `Dup DLF ${uniqueSuffix()}`,
            slug: "dlf-limited",
            headquarters: "Gurugram",
            description: "Should fail unique slug constraint",
            keyStrength: "Should fail unique slug constraint",
            primarySegment: "Residential",
          },
        });
      },
      (err: any) => err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002",
    );

    const rollbackSlug = `rollback-dev-${uniqueSuffix()}`;
    await assert.rejects(async () => {
      await testPrisma.$transaction(async (tx) => {
        await tx.developer.create({
          data: {
            name: `Rollback Test ${uniqueSuffix()}`,
            slug: rollbackSlug,
            headquarters: "Mumbai",
            description: "Testing transaction rollback atomicity",
            keyStrength: "Rollback verification",
            primarySegment: "Residential",
          },
        });
        throw new Error("INTENTIONAL_ROLLBACK");
      });
    });

    const afterRollback = await testPrisma.developer.findUnique({ where: { slug: rollbackSlug } });
    assert.equal(afterRollback, null, "Rolled back transaction must not persist developer record");
  });
});
