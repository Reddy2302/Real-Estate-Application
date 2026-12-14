import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import { apiRequest, loginViaApi, QA_API_URL } from "../../utils/api-client.ts";
import { cleanupTestUserByEmail, createVerifiedUser, Role, testPrisma } from "../../utils/database.ts";
import { uniqueSuffix } from "../../utils/test-data.ts";

describe("Security Testing (OWASP Top 10 Controls)", () => {
  let buyerEmail = "";
  let ownerEmail = "";
  let buyerToken = "";
  let ownerToken = "";
  const createdPropIds: string[] = [];

  before(async () => {
    await testPrisma.$connect();
    const s = uniqueSuffix();
    buyerEmail = `sec-buyer-${s}@estatehub.test`;
    ownerEmail = `sec-owner-${s}@estatehub.test`;
    await createVerifiedUser({ name: "Sec Buyer", email: buyerEmail, password: "SecPassword!2026", role: Role.BUYER });
    await createVerifiedUser({ name: "Sec Owner", email: ownerEmail, password: "SecPassword!2026", role: Role.OWNER });
    buyerToken = (await loginViaApi(buyerEmail, "SecPassword!2026")).accessToken;
    ownerToken = (await loginViaApi(ownerEmail, "SecPassword!2026")).accessToken;
  });

  after(async () => {
    for (const id of createdPropIds) await testPrisma.property.deleteMany({ where: { id } });
    await cleanupTestUserByEmail(buyerEmail);
    await cleanupTestUserByEmail(ownerEmail);
    await testPrisma.$disconnect();
  });

  test("SQL Injection payloads in search and login do not leak SQL errors or bypass auth", async () => {
    const sqliSearch = await apiRequest("/api/properties/search?q=' OR 1=1 --&city='; DROP TABLE \"User\"; --");
    assert.equal(sqliSearch.status, 200);
    assert.ok(Array.isArray(sqliSearch.json.data.items));

    const sqliLogin = await apiRequest("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email: "admin@example.com' OR '1'='1", password: "anything" }),
    });
    assert.equal(sqliLogin.status, 400);
  });

  test("IDOR & Broken Access Control: user cannot modify another owner's property or access admin routes", async () => {
    const propRes = await apiRequest<any>("/api/properties", {
      method: "POST",
      token: ownerToken,
      body: JSON.stringify({
        title: `Sec Property ${uniqueSuffix()}`,
        description: "Security test property listing for IDOR verification.",
        category: "Apartment",
        transactionType: "SALE",
        price: 15000000,
        address: "MG Road",
        state: "Karnataka",
        city: "Bengaluru",
        locality: "MG Road",
        pinCode: "560001",
      }),
    });
    assert.equal(propRes.status, 201);
    createdPropIds.push(propRes.json.data.id);

    const idorEdit = await apiRequest(`/api/properties/${propRes.json.data.id}`, {
      method: "PUT",
      token: buyerToken,
      body: JSON.stringify({ title: "Hijacked Property Title" }),
    });
    assert.equal(idorEdit.status, 403);

    const adminAttempt = await apiRequest("/api/admin/users", { token: buyerToken });
    assert.equal(adminAttempt.status, 403);
  });

  test("Security headers (Helmet), malformed JSON handling, and no sensitive credential leakage", async () => {
    const health = await fetch(`${QA_API_URL}/api/health`);
    assert.equal(health.headers.get("x-powered-by"), null);
    assert.equal(health.headers.get("x-content-type-options"), "nosniff");

    const malformed = await fetch(`${QA_API_URL}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{bad-json",
    });
    assert.equal(malformed.status, 400);
    const bodyText = await malformed.text();
    assert.ok(!bodyText.includes("prisma"), "Error response must not expose internal stack traces");

    // Verify public developer endpoint does not expose manager passwords or secrets
    const devRes = await apiRequest("/api/developers");
    const serialized = JSON.stringify(devRes.json);
    assert.ok(!serialized.includes("passwordHash"));
  });

  test("Rate limiting enforces 429 when x-enforce-rate-limit header triggers threshold", async () => {
    let hit429 = false;
    for (let i = 0; i < 7; i++) {
      const res = await apiRequest("/api/contact", {
        method: "POST",
        headers: { "x-enforce-rate-limit": "1" },
        body: JSON.stringify({
          name: "Rate Test",
          email: "ratetest@estatehub.test",
          message: "Testing rate limit enforcement on public endpoint.",
        }),
      });
      if (res.status === 429) {
        hit429 = true;
        break;
      }
    }
    assert.equal(hit429, true, "Expected rate limiter to return HTTP 429");
  });
});
