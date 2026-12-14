import type { Page } from "@playwright/test";

export class PropertyPage {
  constructor(private readonly page: Page) {}

  async goto(slug: string) {
    await this.page.goto(`/property/${slug}`);
  }

  async submitEnquiry(params: { name: string; email: string; phone: string; message?: string }) {
    await this.page.getByRole("button", { name: "Contact Owner" }).click();
    await this.page.locator('input[name="name"]').fill(params.name);
    await this.page.locator('input[name="email"]').fill(params.email);
    await this.page.locator('input[name="phone"]').fill(params.phone);
    if (params.message) {
      await this.page.locator('textarea[name="message"]').fill(params.message);
    }
    await this.page.getByRole("button", { name: /Send Enquiry to Seller/i }).click();
  }

  async scheduleVisit(dateIsoYmd: string, timeSlot: string, notes?: string) {
    await this.page.getByRole("button", { name: "Site Visit" }).click();
    await this.page.locator('input[name="date"]').fill(dateIsoYmd);
    await this.page.locator('select[name="timeSlot"]').selectOption(timeSlot);
    if (notes) await this.page.locator('textarea[name="notes"]').fill(notes);
    await this.page.getByRole("button", { name: /Confirm Site Visit Request/i }).click();
  }
}
