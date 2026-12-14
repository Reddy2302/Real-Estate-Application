import { expect, test } from "@playwright/test";
import { LoginPage } from "../../pages/LoginPage.ts";
import { cleanupTestUserByEmail, createVerifiedUser, Role, testPrisma } from "../../utils/database.ts";
import { attachConsoleErrorListener } from "../../utils/helpers.ts";
import { uniqueSuffix } from "../../utils/test-data.ts";

test.describe("Scenario 1 & 7: Customer Registration, Login, Dashboard & RBAC", () => {
  const createdEmails: string[] = [];

  test.afterAll(async () => {
    for (const email of createdEmails) await cleanupTestUserByEmail(email);
    await testPrisma.$disconnect();
  });

  test("Scenario 1: Customer registers, verifies email via token, logs in, views dashboard, and logs out", async ({ page }) => {
    const errors = attachConsoleErrorListener(page);
    const email = `e2e-cust-${uniqueSuffix()}@estatehub.test`;
    createdEmails.push(email);
    const password = "E2eCustomerPassword!2026";

    await page.goto("/register");
    await page.locator('input[name="name"]').fill("E2E Customer");
    await page.locator('input[name="email"]').fill(email);
    await page.locator('input[name="phone"]').fill(`+9197${String(Date.now()).slice(-8)}`);
    await page.locator('select[name="role"]').selectOption("BUYER");
    await page.locator('input[name="password"]').fill(password);
    await page.locator('input[name="confirmPassword"]').fill(password);
    await page.locator('input[type="checkbox"]').check();
    await page.getByRole("button", { name: /Create Account/i }).click();

    await expect(page.getByText(/verification link was sent/i)).toBeVisible();

    // Mark email verified in isolated test DB (simulating clicking the email verification link)
    await testPrisma.user.update({ where: { email }, data: { emailVerified: true } });

    const loginPage = new LoginPage(page);
    await loginPage.goto();
    await loginPage.login(email, password);

    await page.waitForURL("**/dashboard");
    await expect(page.getByRole("heading", { name: /Welcome back, E2E Customer/i })).toBeVisible();

    await page.getByRole("button", { name: /Logout/i }).click();
    await page.waitForURL("**/");
    expect(errors).toEqual([]);
  });

  test("Scenario 7: Role-Based Access Control (Customer vs Admin)", async ({ page }) => {
    const s = uniqueSuffix();
    const custEmail = `e2e-rbac-cust-${s}@estatehub.test`;
    const adminEmail = `e2e-rbac-admin-${s}@estatehub.test`;
    createdEmails.push(custEmail, adminEmail);

    await createVerifiedUser({ name: "RBAC Customer", email: custEmail, password: "RbacPassword!2026", role: Role.BUYER });
    await createVerifiedUser({ name: "RBAC Admin", email: adminEmail, password: "RbacPassword!2026", role: Role.ADMIN });

    // Unauthenticated /dashboard redirects to /login
    await page.goto("/dashboard");
    await page.waitForURL("**/login");

    // Login as Customer -> Admin tabs must NOT exist
    const loginPage = new LoginPage(page);
    await loginPage.login(custEmail, "RbacPassword!2026");
    await page.waitForURL("**/dashboard");
    await expect(page.getByRole("button", { name: "Developers", exact: true })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Users", exact: true })).toHaveCount(0);

    // Logout & Login as Admin -> Admin modules ARE visible
    await page.getByRole("button", { name: /Logout/i }).click();
    await loginPage.goto();
    await loginPage.login(adminEmail, "RbacPassword!2026");
    await page.waitForURL("**/dashboard");
    await expect(page.getByRole("button", { name: "Developers", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Properties", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Users", exact: true })).toBeVisible();
  });
});
