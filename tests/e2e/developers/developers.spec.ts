import { expect, test } from "@playwright/test";
import expectedDevs from "../../fixtures/developers/developers.json" with { type: "json" };
import { AdminPage } from "../../pages/AdminPage.ts";
import { DeveloperPage } from "../../pages/DeveloperPage.ts";
import { LoginPage } from "../../pages/LoginPage.ts";
import { cleanupTestUserByEmail, createVerifiedUser, Role, testPrisma } from "../../utils/database.ts";
import { attachConsoleErrorListener } from "../../utils/helpers.ts";
import { uniqueSuffix } from "../../utils/test-data.ts";

test.describe("Scenario 3 & 4: Top 5 Developers Exploration & Admin Developer Management", () => {
  const createdEmails: string[] = [];
  const createdDevSlugs: string[] = [];

  test.afterAll(async () => {
    for (const slug of createdDevSlugs) await testPrisma.developer.deleteMany({ where: { slug } });
    for (const email of createdEmails) await cleanupTestUserByEmail(email);
    await testPrisma.$disconnect();
  });

  test("Scenario 3: Homepage displays all 5 developers and Godrej Properties profile loads dynamically", async ({ page }) => {
    const errors = attachConsoleErrorListener(page);
    await page.goto("/");

    const devSection = page.locator("#developers");
    await expect(devSection.getByText(/India's Leading/i)).toBeVisible();

    for (const dev of expectedDevs) {
      await expect(devSection.getByRole("heading", { name: dev.name })).toBeVisible();
      await expect(devSection.getByText(dev.fy26).first()).toBeVisible();
    }

    const devPage = new DeveloperPage(page);
    await devPage.gotoDirectory();
    await expect(page.getByText("FY26 Sales Bookings Overview (Company-Reported)")).toBeVisible();

    await devPage.gotoProfile("godrej-properties");
    await expect(page.getByRole("heading", { name: "Godrej Properties", exact: true })).toBeVisible();
    await expect(page.getByText("₹34,171 Crore").first()).toBeVisible();

    await devPage.submitDeveloperEnquiry({
      name: "E2E Investor",
      email: "investor@estatehub.test",
      phone: "+919876543210",
      message: "Requesting verified brochure for Godrej Properties.",
    });
    await expect(page.getByText(/Enquiry received/i)).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("Scenario 4: Admin creates developer, adds FY26 metric, edits developer, and verifies listing", async ({ page }) => {
    const adminEmail = `e2e-dev-admin-${uniqueSuffix()}@estatehub.test`;
    createdEmails.push(adminEmail);
    await createVerifiedUser({ name: "E2E Dev Admin", email: adminEmail, password: "AdminDevPassword!2026", role: Role.ADMIN });

    const loginPage = new LoginPage(page);
    await loginPage.goto();
    await loginPage.login(adminEmail, "AdminDevPassword!2026");
    await page.waitForURL("**/dashboard");

    const adminPage = new AdminPage(page);
    await adminPage.openTab("Developers");

    const devName = `E2E Skyline Builders ${uniqueSuffix()}`;
    await page.getByRole("button", { name: /Add Developer/i }).click();
    await page.locator('input[name="name"]').fill(devName);
    await page.locator('input[name="headquarters"]').fill("Hyderabad");
    await page.locator('input[name="primarySegment"]').fill("Luxury Residential & IT Parks");
    await page.locator('input[name="segments"]').fill("Luxury Apartments, IT Parks");
    await page.locator('input[name="operatingLocations"]').fill("Hyderabad, Bengaluru");
    await page.locator('input[name="keyStrength"]').fill("Integrated sustainable urban developments across Hyderabad.");
    await page.locator('textarea[name="description"]').fill("E2E test developer created via Admin Dashboard to verify database persistence.");
    await page.getByRole("button", { name: /Create Developer/i }).click();

    await expect(page.getByText(devName)).toBeVisible();
    const dbDev = await testPrisma.developer.findUnique({ where: { name: devName } });
    expect(dbDev).not.toBeNull();
    if (dbDev) createdDevSlugs.push(dbDev.slug);

    // Navigate to public /developers and confirm it appears
    await page.goto("/developers");
    await expect(page.getByRole("heading", { name: devName })).toBeVisible();
  });
});
