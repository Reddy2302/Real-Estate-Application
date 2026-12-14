import type { Page } from "@playwright/test";

export class DeveloperPage {
  constructor(private readonly page: Page) {}

  async gotoDirectory() {
    await this.page.goto("/developers");
  }

  async gotoProfile(slug: string) {
    await this.page.goto(`/developers/${slug}`);
  }

  async submitDeveloperEnquiry(params: { name: string; email: string; phone: string; message?: string }) {
    await this.page.locator('#developer-enquiry input[name="name"]').fill(params.name);
    await this.page.locator('#developer-enquiry input[name="email"]').fill(params.email);
    await this.page.locator('#developer-enquiry input[name="phone"]').fill(params.phone);
    if (params.message) {
      await this.page.locator('#developer-enquiry textarea[name="message"]').fill(params.message);
    }
    await this.page.getByRole("button", { name: /Submit Developer Enquiry/i }).click();
  }
}
