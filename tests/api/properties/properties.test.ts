import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import propFixture from "../../fixtures/properties/properties.json" with { type: "json" };
import { apiRequest, loginViaApi } from "../../utils/api-client.ts";
import { cleanupTestUserByEmail, createVerifiedUser, Role, testPrisma } from "../../utils/database.ts";
import { INVALID_FILE_BASE64, TINY_VALID_PNG_BASE64, uniqueSuffix } from "../../utils/test-data.ts";

describe("API: Properties, Search Filters, Boundary & Media Upload Suite", () => {
  let ownerEmail = "";
  let adminEmail = "";
  let ownerToken = "";
  let adminToken = "";
  const createdPropertyIds: string[] = [];

  before(async () => {
    await testPrisma.$connect();
    const s = uniqueSuffix();
    ownerEmail = `api-prop-owner-${s}@estatehub.test`;
    adminEmail = `api-prop-admin-${s}@estatehub.test`;
    await createVerifiedUser({ name: "Prop Owner", email: ownerEmail, password: "QaPropPassword!2026", role: Role.OWNER });
    await createVerifiedUser({ name: "Prop Admin", email: adminEmail, password: "QaPropPassword!2026", role: Role.ADMIN });
    ownerToken = (await loginViaApi(ownerEmail, "QaPropPassword!2026")).accessToken;
    adminToken = (await loginViaApi(adminEmail, "QaPropPassword!2026")).accessToken;
  });

  after(async () => {
    for (const id of createdPropertyIds) await testPrisma.property.deleteMany({ where: { id } });
    await cleanupTestUserByEmail(ownerEmail);
    await cleanupTestUserByEmail(adminEmail);
    await testPrisma.$disconnect();
  });

  test("POST /api/uploads accepts valid PNG and rejects invalid text payload", async () => {
    const ok = await apiRequest<any>("/api/uploads", {
      method: "POST",
      token: ownerToken,
      body: JSON.stringify({ data: TINY_VALID_PNG_BASE64, fileName: "tiny.png" }),
    });
    assert.equal(ok.status, 201);
    assert.ok(ok.json.data.relativeUrl.startsWith("/uploads/"));

    const bad = await apiRequest("/api/uploads", {
      method: "POST",
      token: ownerToken,
      body: JSON.stringify({ data: INVALID_FILE_BASE64, fileName: "evil.txt" }),
    });
    assert.equal(bad.status, 400);
  });

  test("POST /api/properties enforces boundary validation (zero/negative price, empty title, invalid min/max price)", async () => {
    const zeroPrice = await apiRequest("/api/properties", {
      method: "POST",
      token: ownerToken,
      body: JSON.stringify({ ...propFixture.sampleBengaluru3Bhk, price: 0 }),
    });
    assert.equal(zeroPrice.status, 400);

    const negPrice = await apiRequest("/api/properties", {
      method: "POST",
      token: ownerToken,
      body: JSON.stringify({ ...propFixture.sampleBengaluru3Bhk, price: -1000 }),
    });
    assert.equal(negPrice.status, 400);

    const emptyTitle = await apiRequest("/api/properties", {
      method: "POST",
      token: ownerToken,
      body: JSON.stringify({ ...propFixture.sampleBengaluru3Bhk, title: "" }),
    });
    assert.equal(emptyTitle.status, 400);

    const badSearchRange = await apiRequest("/api/properties/search?minPrice=5000000&maxPrice=1000000");
    assert.equal(badSearchRange.status, 400);
  });

  test("Property lifecycle: create -> approve -> search filters & sorting -> update availability -> archive", async () => {
    const created = await apiRequest<any>("/api/properties", {
      method: "POST",
      token: ownerToken,
      body: JSON.stringify({ ...propFixture.sampleBengaluru3Bhk, title: `QA Villa ${uniqueSuffix()}` }),
    });
    assert.equal(created.status, 201);
    const prop = created.json.data;
    createdPropertyIds.push(prop.id);
    assert.equal(prop.status, "PENDING_APPROVAL");

    const approved = await apiRequest<any>(`/api/admin/properties/${prop.id}/status`, {
      method: "PATCH",
      token: adminToken,
      body: JSON.stringify({ status: "PUBLISHED" }),
    });
    assert.equal(approved.status, 200);
    assert.equal(approved.json.data.verified, true);

    const search = await apiRequest<any>(
      "/api/properties/search?city=Bengaluru&locality=Indiranagar&bhk=3&minPrice=10000000&maxPrice=50000000&readyToMove=true&amenities=Private%20Clubhouse&sort=price_asc",
    );
    assert.equal(search.status, 200);
    assert.ok(search.json.data.items.some((p: any) => p.id === prop.id));

    const sold = await apiRequest<any>(`/api/properties/${prop.id}/availability`, {
      method: "PATCH",
      token: ownerToken,
      body: JSON.stringify({ status: "SOLD" }),
    });
    assert.equal(sold.status, 200);
    assert.equal(sold.json.data.status, "SOLD");

    const uploadImg = await apiRequest<any>("/api/uploads", {
      method: "POST",
      token: ownerToken,
      body: JSON.stringify({ data: TINY_VALID_PNG_BASE64, fileName: "gallery.png" }),
    });
    assert.equal(uploadImg.status, 201);

    const addImages = await apiRequest<any>(`/api/properties/${prop.id}/images`, {
      method: "POST",
      token: ownerToken,
      body: JSON.stringify({
        images: [
          { url: uploadImg.json.data.relativeUrl, category: "LIVING_ROOM", caption: "Living room", isCover: false },
          { url: uploadImg.json.data.relativeUrl, category: "FLOOR_PLAN", caption: "Floor plan", isCover: true },
        ],
      }),
    });
    assert.equal(addImages.status, 201);
    assert.ok(Array.isArray(addImages.json.data) && addImages.json.data.length >= 2);

    const listImages = await apiRequest<any>(`/api/properties/${prop.id}/images`);
    assert.equal(listImages.status, 200);
    assert.equal(listImages.json.data[0].isCover, true);

    const archived = await apiRequest(`/api/properties/${prop.id}`, {
      method: "DELETE",
      token: ownerToken,
    });
    assert.equal(archived.status, 200);
  });
});
