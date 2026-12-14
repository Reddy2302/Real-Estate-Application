import type { Page } from "@playwright/test";

export class LoginPage {
  constructor(private readonly page: Page) {}

  async goto() {
    await this.page.goto("/login", { waitUntil: "domcontentloaded" });
  }

  async login(identifier: string, password: string) {
    await this.page.locator('input[name="identifier"]').fill(identifier);
    await this.page.locator('input[name="password"]').fill(password);
    await this.page.locator('button[type="submit"], form button').first().click();
  }
}
