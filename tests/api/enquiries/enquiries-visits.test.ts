import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import propFixture from "../../fixtures/properties/properties.json" with { type: "json" };
import { apiRequest, loginViaApi } from "../../utils/api-client.ts";
import { cleanupTestUserByEmail, createVerifiedUser, Role, testPrisma } from "../../utils/database.ts";
import { futureIsoDate, uniqueSuffix } from "../../utils/test-data.ts";

describe("API: Projects, Enquiries, Site Visits & Admin Suite", () => {
  let adminEmail = "";
  let buyerEmail = "";
  let agentEmail = "";
  let adminToken = "";
  let buyerToken = "";
  let agentId = "";
  const createdProjectIds: string[] = [];
  const createdPropertyIds: string[] = [];

  before(async () => {
    await testPrisma.$connect();
    const s = uniqueSuffix();
    adminEmail = `api-eng-admin-${s}@estatehub.test`;
    buyerEmail = `api-eng-buyer-${s}@estatehub.test`;
    agentEmail = `api-eng-agent-${s}@estatehub.test`;

    await createVerifiedUser({ name: "Eng Admin", email: adminEmail, password: "QaEngPassword!2026", role: Role.ADMIN });
    await createVerifiedUser({ name: "Eng Buyer", email: buyerEmail, password: "QaEngPassword!2026", role: Role.BUYER });
    const agent = await createVerifiedUser({ name: "Eng Agent", email: agentEmail, password: "QaEngPassword!2026", role: Role.AGENT });
    agentId = agent.id;

    adminToken = (await loginViaApi(adminEmail, "QaEngPassword!2026")).accessToken;
    buyerToken = (await loginViaApi(buyerEmail, "QaEngPassword!2026")).accessToken;
  });

  after(async () => {
    for (const id of createdPropertyIds) await testPrisma.property.deleteMany({ where: { id } });
    for (const id of createdProjectIds) await testPrisma.project.deleteMany({ where: { id } });
    await cleanupTestUserByEmail(adminEmail);
    await cleanupTestUserByEmail(buyerEmail);
    await cleanupTestUserByEmail(agentEmail);
    await testPrisma.$disconnect();
  });

  test("Project -> Property -> Enquiry -> Assignment -> Site Visit conflict detection", async () => {
    const godrej = await testPrisma.developer.findUnique({ where: { slug: "godrej-properties" } });
    assert.ok(godrej);

    const projRes = await apiRequest<any>("/api/admin/projects", {
      method: "POST",
      token: adminToken,
      body: JSON.stringify({
        name: `QA Parkview ${uniqueSuffix()}`,
        developerId: godrej.id,
        city: "Bengaluru",
        state: "Karnataka",
        locality: "Whitefield",
        address: "ITPL Main Road, Whitefield",
        category: "Residential Projects",
        projectType: "RESIDENTIAL",
        constructionStatus: "UNDER_CONSTRUCTION",
        reraNumber: "PRM/KA/RERA/QA/002",
        minPrice: 12000000,
        maxPrice: 24000000,
        totalUnits: 120,
        availableUnits: 45,
        description: "Verified QA residential project linked to Godrej Properties.",
        verified: true,
      }),
    });
    assert.equal(projRes.status, 201);
    const project = projRes.json.data;
    createdProjectIds.push(project.id);

    const propRes = await apiRequest<any>("/api/properties", {
      method: "POST",
      token: adminToken,
      body: JSON.stringify({
        ...propFixture.sampleBengaluru3Bhk,
        title: `QA Unit ${uniqueSuffix()}`,
        developerId: godrej.id,
        projectId: project.id,
      }),
    });
    assert.equal(propRes.status, 201);
    const property = propRes.json.data;
    createdPropertyIds.push(property.id);

    // Property enquiry
    const enqRes = await apiRequest<any>("/api/enquiries", {
      method: "POST",
      token: buyerToken,
      body: JSON.stringify({
        propertyId: property.id,
        phone: "+919876500001",
        message: "Please share floor plan and payment schedule.",
      }),
    });
    assert.equal(enqRes.status, 201);
    const enquiryId = enqRes.json.data.id;

    const assignRes = await apiRequest(`/api/admin/enquiries/${enquiryId}/assign`, {
      method: "PATCH",
      token: adminToken,
      body: JSON.stringify({ assignedToId: agentId }),
    });
    assert.equal(assignRes.status, 200);

    const statusRes = await apiRequest(`/api/admin/enquiries/${enquiryId}/status`, {
      method: "PATCH",
      token: adminToken,
      body: JSON.stringify({ status: "CONTACTED", note: "Called customer" }),
    });
    assert.equal(statusRes.status, 200);

    // Site visit + conflict check
    const visitDate = futureIsoDate(5).slice(0, 10) + "T00:00:00.000Z";
    const visit1 = await apiRequest<any>("/api/visits", {
      method: "POST",
      token: buyerToken,
      body: JSON.stringify({ propertyId: property.id, date: visitDate, timeSlot: "11:00-12:00" }),
    });
    assert.equal(visit1.status, 201);
    const visitId = visit1.json.data.id;

    // Approve visit1 -> slot becomes booked
    const approveVisit = await apiRequest(`/api/admin/visits/${visitId}`, {
      method: "PATCH",
      token: adminToken,
      body: JSON.stringify({ status: "APPROVED" }),
    });
    assert.equal(approveVisit.status, 200);

    // Booking overlapping slot must return 409 Conflict
    const conflict = await apiRequest("/api/visits", {
      method: "POST",
      token: buyerToken,
      body: JSON.stringify({ propertyId: property.id, date: visitDate, timeSlot: "11:00-12:00" }),
    });
    assert.equal(conflict.status, 409);

    const cancel = await apiRequest(`/api/visits/${visitId}`, { method: "DELETE", token: buyerToken });
    assert.equal(cancel.status, 200);

    // Admin dashboard KPIs
    const dash = await apiRequest<any>("/api/admin/dashboard", { token: adminToken });
    assert.equal(dash.status, 200);
    assert.ok(dash.json.data.totalDevelopers >= 5);
    assert.ok(dash.json.data.totalProjects >= 1);
  });
});
