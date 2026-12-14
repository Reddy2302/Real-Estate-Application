import type { Page } from "@playwright/test";

export class AdminPage {
  constructor(private readonly page: Page) {}

  async goto() {
    await this.page.goto("/dashboard");
  }

  async openTab(tabName: string) {
    await this.page.getByRole("button", { name: tabName, exact: true }).click();
  }
}
