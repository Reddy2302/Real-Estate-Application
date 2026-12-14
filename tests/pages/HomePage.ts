import type { Page } from "@playwright/test";

export class HomePage {
  constructor(private readonly page: Page) {}

  async goto() {
    await this.page.goto("/");
  }

  async searchProperties(city: string, tab: "BUY" | "RENT" | "COMMERCIAL" | "NEW PROJECTS" = "BUY") {
    await this.page.getByRole("tab", { name: tab, exact: true }).click();
    await this.page.getByPlaceholder("Bengaluru, Mumbai, Gurugram...").fill(city);
    await this.page.locator("a.search-submit").click();
  }
}
