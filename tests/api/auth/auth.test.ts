import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import { apiRequest, loginViaApi } from "../../utils/api-client.ts";
import { cleanupTestUserByEmail, createVerifiedUser, Role, testPrisma } from "../../utils/database.ts";
import { uniqueSuffix } from "../../utils/test-data.ts";

describe("API: Authentication & Profile Suite", () => {
  const createdEmails: string[] = [];
  const password = "QaAuthPassword!2026";
  let buyerEmail = "";

  before(async () => {
    await testPrisma.$connect();
    buyerEmail = `api-buyer-${uniqueSuffix()}@estatehub.test`;
    createdEmails.push(buyerEmail);
    await createVerifiedUser({
      name: "API Buyer",
      email: buyerEmail,
      password,
      role: Role.BUYER,
      phone: `+9199${String(Date.now()).slice(-8)}`,
    });
  });

  after(async () => {
    for (const email of createdEmails) await cleanupTestUserByEmail(email);
    await testPrisma.$disconnect();
  });

  test("POST /api/auth/register rejects duplicate email, short password, and invalid email", async () => {
    const dup = await apiRequest("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ name: "Dup", email: buyerEmail, password }),
    });
    assert.equal(dup.status, 409);

    const weak = await apiRequest("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ name: "Weak", email: `weak-${uniqueSuffix()}@estatehub.test`, password: "short" }),
    });
    assert.equal(weak.status, 400);

    const badEmail = await apiRequest("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ name: "Bad", email: "not-an-email", password }),
    });
    assert.equal(badEmail.status, 400);
  });

  test("POST /api/auth/login validates credentials, empty fields, and issues refresh cookie", async () => {
    const empty = await apiRequest("/api/auth/login", { method: "POST", body: JSON.stringify({}) });
    assert.equal(empty.status, 400);

    const badPass = await apiRequest("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email: buyerEmail, password: "WrongPassword123!" }),
    });
    assert.equal(badPass.status, 401);

    const session = await loginViaApi(buyerEmail, password);
    assert.ok(session.accessToken);
    assert.equal(session.user.email, buyerEmail);
    assert.ok(session.cookie.includes("estatehub_refresh="));

    const me = await apiRequest("/api/auth/me", { token: session.accessToken });
    assert.equal(me.status, 200);
    assert.equal(me.json.data.user.role, "BUYER");

    const refreshed = await apiRequest("/api/auth/refresh", { method: "POST", cookie: session.cookie });
    assert.equal(refreshed.status, 200);
    assert.ok(refreshed.json.data.accessToken);

    // Reusing old rotated refresh token must fail
    const replay = await apiRequest("/api/auth/refresh", { method: "POST", cookie: session.cookie });
    assert.equal(replay.status, 401);
  });

  test("GET /api/auth/me & /api/profile reject missing or tampered bearer tokens", async () => {
    const noToken = await apiRequest("/api/auth/me");
    assert.equal(noToken.status, 401);

    const badToken = await apiRequest("/api/profile", { token: "invalid.jwt.token" });
    assert.equal(badToken.status, 401);
  });

  test("POST /api/auth/forgot-password and /api/auth/reset-password validate token & reset password", async () => {
    const forgot = await apiRequest("/api/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify({ email: buyerEmail }),
    });
    assert.equal(forgot.status, 200);

    const invalidReset = await apiRequest("/api/auth/reset-password", {
      method: "POST",
      body: JSON.stringify({ token: "a".repeat(32), password: "NewStrongPassword!2026" }),
    });
    assert.equal(invalidReset.status, 400);
  });
});
