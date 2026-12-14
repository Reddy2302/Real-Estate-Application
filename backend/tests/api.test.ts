import "dotenv/config";
import assert from "node:assert/strict";
import http from "node:http";
import { after, before, describe, test } from "node:test";
import { PrismaClient, Role } from "@prisma/client";
import bcrypt from "bcryptjs";
import { app } from "../src/app.js";
import { clearRateLimits } from "../src/middleware/security.js";
import { testEmailOutbox } from "../src/services/email.service.js";

process.env.NODE_ENV = "test";
process.env.EMAIL_PROVIDER = "test";

const prisma = new PrismaClient();
let server: http.Server;
let baseUrl = "";

async function api(
  path: string,
  options: RequestInit & { token?: string; cookie?: string } = {},
): Promise<{ status: number; json: Record<string, any>; headers: Headers }> {
  const headers = new Headers(options.headers);
  if (options.token) headers.set("Authorization", `Bearer ${options.token}`);
  if (options.cookie) headers.set("Cookie", options.cookie);
  if (options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  const response = await fetch(`${baseUrl}${path}`, { ...options, headers });
  const json = (await response.json()) as Record<string, any>;
  return { status: response.status, json, headers: response.headers };
}

describe("EstateHub Elite Backend API Integration Tests", () => {
  const createdUserIds: string[] = [];
  const createdDeveloperIds: string[] = [];
  const createdProjectIds: string[] = [];
  const createdPropertyIds: string[] = [];

  let adminToken = "";
  let buyerToken = "";
  let ownerToken = "";

  before(async () => {
    clearRateLimits();
    await prisma.$connect();
    server = app.listen(0);
    await new Promise<void>((resolve) => server.once("listening", () => resolve()));
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("Failed to bind ephemeral port");
    baseUrl = `http://127.0.0.1:${address.port}`;

    // Create isolated test users
    const suffix = Date.now();
    const passHash = await bcrypt.hash("StrongTestPassword!123", 10);

    const adminUser = await prisma.user.create({
      data: {
        name: "Test Admin",
        email: `test-admin-${suffix}@estatehub.test`,
        passwordHash: passHash,
        role: Role.ADMIN,
        emailVerified: true,
      },
    });
    const ownerUser = await prisma.user.create({
      data: {
        name: "Test Owner",
        email: `test-owner-${suffix}@estatehub.test`,
        passwordHash: passHash,
        role: Role.OWNER,
        emailVerified: true,
      },
    });
    const buyerUser = await prisma.user.create({
      data: {
        name: "Test Buyer",
        email: `test-buyer-${suffix}@estatehub.test`,
        passwordHash: passHash,
        role: Role.BUYER,
        emailVerified: true,
      },
    });
    createdUserIds.push(adminUser.id, ownerUser.id, buyerUser.id);

    const adminLogin = await api("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email: adminUser.email, password: "StrongTestPassword!123" }),
    });
    assert.equal(adminLogin.status, 200);
    adminToken = adminLogin.json.data.accessToken;

    const ownerLogin = await api("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email: ownerUser.email, password: "StrongTestPassword!123" }),
    });
    assert.equal(ownerLogin.status, 200);
    ownerToken = ownerLogin.json.data.accessToken;

    const buyerLogin = await api("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email: buyerUser.email, password: "StrongTestPassword!123" }),
    });
    assert.equal(buyerLogin.status, 200);
    buyerToken = buyerLogin.json.data.accessToken;
  });

  after(async () => {
    for (const id of createdPropertyIds) {
      await prisma.property.deleteMany({ where: { id } });
    }
    for (const id of createdProjectIds) {
      await prisma.project.deleteMany({ where: { id } });
    }
    for (const id of createdDeveloperIds) {
      await prisma.developer.deleteMany({ where: { id } });
    }
    if (createdUserIds.length) {
      await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }
    await prisma.$disconnect();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  test("GET /api/health confirms PostgreSQL connectivity", async () => {
    const res = await api("/api/health");
    assert.equal(res.status, 200);
    assert.equal(res.json.success, true);
    assert.equal(res.json.data.database, "connected");
  });

  test("Top 5 Real Estate Developers in India are seeded with FY26 sales bookings & zero fake projects", async () => {
    const res = await api("/api/developers?featured=true&limit=10");
    assert.equal(res.status, 200);
    const items = res.json.data.items as Array<Record<string, any>>;
    assert.ok(items.length >= 5, "Expected at least 5 featured developers");

    const expected = new Map<string, string>([
      ["dlf-limited", "₹20,143 Crore"],
      ["lodha-developers", "₹20,530 Crore"],
      ["godrej-properties", "₹34,171 Crore"],
      ["prestige-estates", "₹30,024 Crore"],
      ["oberoi-realty", "₹5,447 Crore"],
    ]);

    for (const [slug, expectedBooking] of expected) {
      const dev = items.find((item) => item.slug === slug);
      assert.ok(dev, `Expected developer ${slug} to be returned`);
      assert.equal(dev.verified, true);
      assert.equal(dev.fy26SalesBookings?.value, expectedBooking);
      assert.equal(dev.fy26SalesBookings?.isCompanyReported, true);
      assert.equal(dev.marketCap, null, "Market cap must not be hardcoded without verified source/as-of date");

      const profileRes = await api(`/api/developers/${slug}`);
      assert.equal(profileRes.status, 200);
      assert.equal(profileRes.json.data.slug, slug);
    }
  });

  test("Auth flow: register, email verification token, login, and authorization enforcement", async () => {
    const uniqueEmail = `test-reg-${Date.now()}@estatehub.test`;
    const reg = await api("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({
        name: "Test Registrant",
        email: uniqueEmail,
        phone: `+9198${String(Date.now()).slice(-8)}`,
        password: "VerySecurePassphrase!99",
        role: "BUYER",
      }),
    });
    assert.equal(reg.status, 201);
    const created = await prisma.user.findUnique({ where: { email: uniqueEmail } });
    assert.ok(created);
    createdUserIds.push(created.id);

    // Unverified user cannot log in
    const unverifiedLogin = await api("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email: uniqueEmail, password: "VerySecurePassphrase!99" }),
    });
    assert.equal(unverifiedLogin.status, 403);

    // Extract token from captured verification email
    const emailEntry = testEmailOutbox.find((m) => m.to === uniqueEmail);
    assert.ok(emailEntry, "Expected verification email in test outbox");
    const tokenMatch = emailEntry.text.match(/token=([^\s]+)/);
    assert.ok(tokenMatch?.[1], "Expected verification token in email URL");

    const verify = await api("/api/auth/verify-email", {
      method: "POST",
      body: JSON.stringify({ token: decodeURIComponent(tokenMatch[1]) }),
    });
    assert.equal(verify.status, 200);

    const verifiedLogin = await api("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email: uniqueEmail, password: "VerySecurePassphrase!99" }),
    });
    assert.equal(verifiedLogin.status, 200);
    assert.ok(verifiedLogin.json.data.accessToken);
  });

  test("RBAC prevents buyers/owners from accessing admin endpoints", async () => {
    const buyerAdminAttempt = await api("/api/admin/dashboard", { token: buyerToken });
    assert.equal(buyerAdminAttempt.status, 403);

    const ownerDevAttempt = await api("/api/admin/developers", {
      method: "POST",
      token: ownerToken,
      body: JSON.stringify({ name: "Unauthorized" }),
    });
    assert.equal(ownerDevAttempt.status, 403);

    const unauthAttempt = await api("/api/admin/dashboard");
    assert.equal(unauthAttempt.status, 401);
  });

  test("Developer -> Project -> Property -> Search -> Favourites -> Enquiry full lifecycle", async () => {
    // 1. Admin creates a test developer
    const devRes = await api("/api/admin/developers", {
      method: "POST",
      token: adminToken,
      body: JSON.stringify({
        name: `Test Estates ${Date.now()}`,
        headquarters: "Bengaluru",
        primarySegment: "Luxury Residential",
        description: "A verified test real estate developer created for integration testing.",
        keyStrength: "Strong engineering quality and timely delivery across Bengaluru.",
        segments: ["Luxury Residential"],
        operatingLocations: ["Bengaluru"],
        verified: true,
        featured: false,
      }),
    });
    assert.equal(devRes.status, 201);
    const dev = devRes.json.data;
    createdDeveloperIds.push(dev.id);

    // 2. Market cap without asOfDate is rejected by validation
    const invalidMetric = await api(`/api/admin/developers/${dev.id}/metrics`, {
      method: "POST",
      token: adminToken,
      body: JSON.stringify({
        financialYear: "FY26",
        metricType: "MARKET_CAP",
        metricName: "Market Capitalization",
        displayValue: "₹50,000 Crore",
        source: "NSE",
        reportingDate: new Date().toISOString(),
      }),
    });
    assert.equal(invalidMetric.status, 400);

    // 3. Admin creates a verified project under that developer
    const projRes = await api("/api/admin/projects", {
      method: "POST",
      token: adminToken,
      body: JSON.stringify({
        name: "Serene Horizon Towers",
        developerId: dev.id,
        city: "Bengaluru",
        state: "Karnataka",
        locality: "Indiranagar",
        address: "100 Feet Road, Indiranagar",
        category: "Luxury Apartments",
        projectType: "RESIDENTIAL",
        constructionStatus: "READY_TO_MOVE",
        reraNumber: "PRM/KA/RERA/TEST/001",
        minPrice: 25000000,
        maxPrice: 45000000,
        description: "Verified test residential project with landscaped gardens and clubhouse.",
        amenities: ["Private Clubhouse", "EV Charging"],
        verified: true,
      }),
    });
    assert.equal(projRes.status, 201);
    const project = projRes.json.data;
    createdProjectIds.push(project.id);

    // 4. Owner submits a property linked to that project & developer -> starts as PENDING_APPROVAL
    const propRes = await api("/api/properties", {
      method: "POST",
      token: ownerToken,
      body: JSON.stringify({
        title: "3 BHK Luxury Sky Home at Serene Horizon",
        description: "Spacious corner 3 BHK apartment overlooking central landscaped gardens with private deck.",
        category: "Apartment",
        transactionType: "SALE",
        price: 32500000,
        address: "Tower A, 12th Floor, 100 Feet Road",
        state: "Karnataka",
        city: "Bengaluru",
        locality: "Indiranagar",
        pinCode: "560038",
        bhk: 3,
        bathrooms: 3,
        balconies: 2,
        carpetArea: 1950,
        builtUpArea: 2450,
        furnishing: "SEMIFURNISHED",
        constructionStatus: "READY_TO_MOVE",
        reraNumber: "PRM/KA/RERA/TEST/001",
        developerId: dev.id,
        projectId: project.id,
        amenities: ["Private Clubhouse", "EV Charging"],
      }),
    });
    assert.equal(propRes.status, 201);
    const property = propRes.json.data;
    createdPropertyIds.push(property.id);
    assert.equal(property.status, "PENDING_APPROVAL");

    // 5. Admin approves & publishes the property
    const approveRes = await api(`/api/admin/properties/${property.id}/status`, {
      method: "PATCH",
      token: adminToken,
      body: JSON.stringify({ status: "PUBLISHED" }),
    });
    assert.equal(approveRes.status, 200);
    assert.equal(approveRes.json.data.status, "PUBLISHED");
    assert.equal(approveRes.json.data.verified, true);

    // 6. Filter properties by developer, city, BHK, RERA, and amenities
    const searchRes = await api(
      `/api/properties/search?developer=${encodeURIComponent(dev.slug)}&city=Bengaluru&bhk=3&readyToMove=true&amenities=EV%20Charging&sort=price_desc`,
    );
    assert.equal(searchRes.status, 200);
    assert.ok(searchRes.json.data.items.some((p: Record<string, any>) => p.id === property.id));

    // 7. Developer profile dynamically includes the new project and property
    const devProfile = await api(`/api/developers/${dev.slug}`);
    assert.equal(devProfile.status, 200);
    assert.equal(devProfile.json.data.projects.length, 1);
    assert.equal(devProfile.json.data.properties.length, 1);

    // 8. Buyer saves favourite & submits enquiry
    const favRes = await api("/api/favorites", {
      method: "POST",
      token: buyerToken,
      body: JSON.stringify({ propertyId: property.id }),
    });
    assert.equal(favRes.status, 201);

    const enqRes = await api("/api/enquiries", {
      method: "POST",
      token: buyerToken,
      body: JSON.stringify({
        propertyId: property.id,
        phone: "+919876543210",
        message: "Interested in scheduling a visit for the 3 BHK Sky Home.",
      }),
    });
    assert.equal(enqRes.status, 201);

    // 9. Property detail tracks recently viewed for authenticated buyer
    const detailRes = await api(`/api/properties/${property.slug}`, { token: buyerToken });
    assert.equal(detailRes.status, 200);

    const recentRes = await api("/api/properties/recently-viewed", { token: buyerToken });
    assert.equal(recentRes.status, 200);
    assert.ok(recentRes.json.data.some((p: Record<string, any>) => p.id === property.id));
  });
});
