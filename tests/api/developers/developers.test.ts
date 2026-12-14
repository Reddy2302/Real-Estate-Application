import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import expectedDevs from "../../fixtures/developers/developers.json" with { type: "json" };
import { apiRequest, loginViaApi } from "../../utils/api-client.ts";
import { cleanupTestUserByEmail, createVerifiedUser, Role, testPrisma } from "../../utils/database.ts";
import { uniqueSuffix } from "../../utils/test-data.ts";

describe("API: Developers & Financial Disclosures Suite", () => {
  let adminEmail = "";
  let adminToken = "";
  const createdDeveloperIds: string[] = [];

  before(async () => {
    await testPrisma.$connect();
    adminEmail = `api-dev-admin-${uniqueSuffix()}@estatehub.test`;
    await createVerifiedUser({
      name: "QA Dev Admin",
      email: adminEmail,
      password: "QaAdminPassword!2026",
      role: Role.ADMIN,
    });
    adminToken = (await loginViaApi(adminEmail, "QaAdminPassword!2026")).accessToken;
  });

  after(async () => {
    for (const id of createdDeveloperIds) await testPrisma.developer.deleteMany({ where: { id } });
    await cleanupTestUserByEmail(adminEmail);
    await testPrisma.$disconnect();
  });

  test("GET /api/developers returns all 5 featured Indian developers with exact FY26 company-reported sales bookings", async () => {
    const res = await apiRequest<{ items: any[]; pagination: any }>("/api/developers?featured=true&limit=10");
    assert.equal(res.status, 200);
    const items = res.json.data!.items;
    assert.ok(items.length >= 5);

    for (const expected of expectedDevs) {
      const found = items.find((d) => d.slug === expected.slug);
      assert.ok(found, `Missing seeded developer: ${expected.name}`);
      assert.equal(found.name, expected.name);
      assert.equal(found.headquarters, expected.headquarters);
      assert.equal(found.verified, true);
      assert.equal(found.fy26SalesBookings?.financialYear, "FY26");
      assert.equal(found.fy26SalesBookings?.value, expected.fy26);
      assert.equal(found.fy26SalesBookings?.isCompanyReported, true);
      assert.ok(found.fy26SalesBookings?.source);
      assert.ok(found.fy26SalesBookings?.reportingDate);
      assert.equal(found.marketCap, null);
    }
  });

  test("GET /api/developers/:id, /projects, and /metrics return full profile & 404 on unknown slug", async () => {
    const profile = await apiRequest<any>("/api/developers/godrej-properties");
    assert.equal(profile.status, 200);
    assert.equal(profile.json.data.name, "Godrej Properties");
    assert.ok(Array.isArray(profile.json.data.segments));
    assert.ok(Array.isArray(profile.json.data.operatingLocations));

    const metrics = await apiRequest<any>("/api/developers/godrej-properties/metrics");
    assert.equal(metrics.status, 200);
    assert.ok(metrics.json.data.items.length >= 1);

    const projects = await apiRequest<any>("/api/developers/godrej-properties/projects");
    assert.equal(projects.status, 200);

    const missing = await apiRequest("/api/developers/nonexistent-builder-xyz");
    assert.equal(missing.status, 404);
  });

  test("Admin developer CRUD + metric source/asOfDate validation", async () => {
    const createRes = await apiRequest<any>("/api/admin/developers", {
      method: "POST",
      token: adminToken,
      body: JSON.stringify({
        name: `QA Builder ${uniqueSuffix()}`,
        headquarters: "Pune",
        primarySegment: "Residential Townships",
        description: "Automated QA builder profile created to verify PostgreSQL persistence.",
        keyStrength: "Consistent quality across Pune residential corridors.",
        segments: ["Residential Townships"],
        operatingLocations: ["Pune"],
        verified: true,
        featured: false,
      }),
    });
    assert.equal(createRes.status, 201);
    const dev = createRes.json.data;
    createdDeveloperIds.push(dev.id);

    const updateRes = await apiRequest<any>(`/api/admin/developers/${dev.id}`, {
      method: "PUT",
      token: adminToken,
      body: JSON.stringify({ headquarters: "Mumbai" }),
    });
    assert.equal(updateRes.status, 200);
    assert.equal(updateRes.json.data.headquarters, "Mumbai");

    // Market cap without asOfDate must be rejected
    const badCap = await apiRequest(`/api/admin/developers/${dev.id}/metrics`, {
      method: "POST",
      token: adminToken,
      body: JSON.stringify({
        financialYear: "FY26",
        metricType: "MARKET_CAP",
        metricName: "Market Capitalization",
        displayValue: "₹12,000 Crore",
        source: "BSE",
        reportingDate: new Date().toISOString(),
      }),
    });
    assert.equal(badCap.status, 400);

    const goodBookings = await apiRequest(`/api/admin/developers/${dev.id}/metrics`, {
      method: "POST",
      token: adminToken,
      body: JSON.stringify({
        financialYear: "FY26",
        metricType: "SALES_BOOKINGS",
        metricName: "Sales Bookings",
        displayValue: "₹4,200 Crore",
        numericValue: 4200,
        unit: "Crore",
        isCompanyReported: true,
        source: "Company-reported FY26 investor release",
        reportingDate: "2026-05-30T00:00:00.000Z",
      }),
    });
    assert.equal(goodBookings.status, 201);

    const archiveRes = await apiRequest(`/api/admin/developers/${dev.id}`, {
      method: "DELETE",
      token: adminToken,
    });
    assert.equal(archiveRes.status, 200);
  });
});
