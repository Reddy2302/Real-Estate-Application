import { expect, test } from "@playwright/test";
import propFixture from "../../fixtures/properties/properties.json" with { type: "json" };
import { AdminPage } from "../../pages/AdminPage.ts";
import { HomePage } from "../../pages/HomePage.ts";
import { LoginPage } from "../../pages/LoginPage.ts";
import { PropertyPage } from "../../pages/PropertyPage.ts";
import { apiRequest, loginViaApi } from "../../utils/api-client.ts";
import { cleanupTestUserByEmail, createVerifiedUser, Role, testPrisma } from "../../utils/database.ts";
import { futureIsoDate, uniqueSuffix } from "../../utils/test-data.ts";

test.describe("Scenario 2, 5 & 6: Property Search, Moderation, Enquiry & Site Visit", () => {
  const createdEmails: string[] = [];
  const createdPropertyIds: string[] = [];

  test.afterAll(async () => {
    for (const id of createdPropertyIds) await testPrisma.property.deleteMany({ where: { id } });
    for (const email of createdEmails) await cleanupTestUserByEmail(email);
    await testPrisma.$disconnect();
  });

  test("Scenario 2 & 6: Search Bengaluru 3 BHK property, submit enquiry, and schedule site visit", async ({ page }) => {
    const s = uniqueSuffix();
    const ownerEmail = `e2e-prop-owner-${s}@estatehub.test`;
    const adminEmail = `e2e-prop-admin-${s}@estatehub.test`;
    const buyerEmail = `e2e-prop-buyer-${s}@estatehub.test`;
    createdEmails.push(ownerEmail, adminEmail, buyerEmail);

    await createVerifiedUser({ name: "E2E Owner", email: ownerEmail, password: "E2ePropPassword!2026", role: Role.OWNER });
    await createVerifiedUser({ name: "E2E Admin", email: adminEmail, password: "E2ePropPassword!2026", role: Role.ADMIN });
    await createVerifiedUser({ name: "E2E Buyer", email: buyerEmail, password: "E2ePropPassword!2026", role: Role.BUYER });

    const ownerToken = (await loginViaApi(ownerEmail, "E2ePropPassword!2026")).accessToken;
    const adminToken = (await loginViaApi(adminEmail, "E2ePropPassword!2026")).accessToken;

    const title = `E2E Bengaluru 3 BHK ${s}`;
    const createRes = await apiRequest<any>("/api/properties", {
      method: "POST",
      token: ownerToken,
      body: JSON.stringify({ ...propFixture.sampleBengaluru3Bhk, title }),
    });
    expect(createRes.status).toBe(201);
    const prop = createRes.json.data;
    createdPropertyIds.push(prop.id);

    // Scenario 5 (Admin approval via UI)
    const loginPage = new LoginPage(page);
    await loginPage.goto();
    await loginPage.login(adminEmail, "E2ePropPassword!2026");
    await page.waitForURL("**/dashboard");

    const adminPage = new AdminPage(page);
    await adminPage.openTab("Properties");
    await expect(page.getByText(title)).toBeVisible();
    await page.getByLabel(`Availability for ${title}`).selectOption("PUBLISHED");
    await expect(page.getByText("Changes saved.")).toBeVisible();

    // Logout admin, login as buyer
    await page.getByRole("button", { name: /Logout/i }).click();
    await loginPage.goto();
    await loginPage.login(buyerEmail, "E2ePropPassword!2026");
    await page.waitForURL("**/dashboard");

    // Scenario 2: Search from Homepage
    const homePage = new HomePage(page);
    await homePage.goto();
    await homePage.searchProperties("Bengaluru", "BUY");
    await page.waitForURL("**/search**");
    await expect(page.getByRole("heading", { name: title })).toBeVisible();

    // Open Property Details & Submit Enquiry + Schedule Site Visit
    await page.getByRole("link", { name: title }).first().click();
    await page.waitForURL(new RegExp(`/propert(y|ies)/${prop.slug}`));

    const propPage = new PropertyPage(page);
    await propPage.submitEnquiry({
      name: "E2E Buyer",
      email: buyerEmail,
      phone: "+919876543211",
    });
    await expect(page.getByText(/Your enquiry has been sent/i)).toBeVisible();

    const visitYmd = futureIsoDate(4).slice(0, 10);
    await propPage.scheduleVisit(visitYmd, "10:00-11:00", "Prefer morning tour");
    await expect(page.getByText(/Site visit scheduled/i)).toBeVisible();

    // Verify in buyer dashboard
    await page.goto("/dashboard");
    await page.getByRole("button", { name: "Visits", exact: true }).click();
    await expect(page.getByText(title)).toBeVisible();

    // Ensure adminToken variable was utilized cleanly
    expect(adminToken).toBeTruthy();
  });
});
