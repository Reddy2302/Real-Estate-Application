import { expect, test } from "@playwright/test";
import { apiRequest, loginViaApi } from "../../utils/api-client.ts";
import { cleanupTestUserByEmail, createVerifiedUser, Role, testPrisma } from "../../utils/database.ts";
import { LoginPage } from "../../pages/LoginPage.ts";
import { uniqueSuffix } from "../../utils/test-data.ts";

const EXPECTED_DEMO_PROPERTIES = [
  {
    slug: "prestige-luxury-residency",
    title: "Prestige Luxury Residency",
    locality: "Whitefield",
    category: "Luxury Apartment",
    price: 16500000,
    bhk: 3,
    builtUpArea: 1850,
    constructionStatus: "READY_TO_MOVE",
  },
  {
    slug: "green-valley-villas",
    title: "Green Valley Villas",
    locality: "Sarjapur Road",
    category: "Independent Villa",
    price: 28000000,
    bhk: 4,
    builtUpArea: 2800,
    constructionStatus: "UNDER_CONSTRUCTION",
  },
  {
    slug: "urban-heights",
    title: "Urban Heights",
    locality: "Electronic City",
    category: "Apartment",
    price: 8500000,
    bhk: 2,
    builtUpArea: 1200,
    constructionStatus: "READY_TO_MOVE",
  },
  {
    slug: "royal-orchid-residency",
    title: "Royal Orchid Residency",
    locality: "Hebbal",
    category: "Luxury Apartment",
    price: 19500000,
    bhk: 3,
    builtUpArea: 1750,
    constructionStatus: "READY_TO_MOVE",
  },
  {
    slug: "green-meadows-estate",
    title: "Green Meadows Estate",
    locality: "Devanahalli",
    category: "Residential Plot",
    price: 6500000,
    bhk: null,
    builtUpArea: null,
    constructionStatus: "AVAILABLE_FOR_PURCHASE",
  },
];

test.describe("5 Demo Property Listings: PostgreSQL, API, Filters, Gallery & Admin", () => {
  const createdEmails: string[] = [];

  test.afterAll(async () => {
    for (const email of createdEmails) await cleanupTestUserByEmail(email);
    await testPrisma.$disconnect();
  });

  test("All 5 demo properties exist in PostgreSQL, render on homepage, and open at /properties/<slug>", async ({ page }) => {
    for (const expected of EXPECTED_DEMO_PROPERTIES) {
      const dbProp = await testPrisma.property.findUnique({
        where: { slug: expected.slug },
        include: { locality: { include: { city: true } }, images: true, amenities: true },
      });
      expect(dbProp).not.toBeNull();
      expect(dbProp?.title).toBe(expected.title);
      expect(dbProp?.locality.name).toBe(expected.locality);
      expect(dbProp?.locality.city.name).toBe("Bengaluru");
      expect(Number(dbProp?.price)).toBe(expected.price);
      expect(dbProp?.images.length).toBeGreaterThanOrEqual(4);
      expect(dbProp?.amenities.length).toBeGreaterThanOrEqual(8);
    }

    await page.goto("/");
    for (const expected of EXPECTED_DEMO_PROPERTIES) {
      await expect(page.getByRole("link", { name: expected.title }).first()).toBeVisible();
    }

    for (const expected of EXPECTED_DEMO_PROPERTIES) {
      await page.goto(`/properties/${expected.slug}`);
      await expect(page.getByRole("heading", { name: expected.title })).toBeVisible();
      await expect(page.getByText(/Sample Demo Listing/i).first()).toBeVisible();
      const firstImg = page.locator("img").first();
      await expect(firstImg).toBeVisible();
    }
  });

  test("Price, location, and property-type filters return matching demo properties from backend", async ({ page }) => {
    await page.goto("/search?city=Bengaluru&locality=Whitefield&category=Luxury+Apartment&minPrice=15000000&maxPrice=20000000");
    await expect(page.getByRole("heading", { name: "Prestige Luxury Residency" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Green Meadows Estate" })).toHaveCount(0);

    await page.goto("/search?city=Bengaluru&locality=Devanahalli&category=Residential+Plot");
    await expect(page.getByRole("heading", { name: "Green Meadows Estate" })).toBeVisible();
    await expect(page.getByText("30 × 50 Feet").first()).toBeVisible();
  });

  test("Wishlist, enquiry submission, and unauthorized admin guard work with real persistence", async ({ page }) => {
    const s = uniqueSuffix();
    const buyerEmail = `demo-buyer-${s}@estatehub.test`;
    createdEmails.push(buyerEmail);
    await createVerifiedUser({ name: "Demo Buyer", email: buyerEmail, password: "DemoBuyer!2026", role: Role.BUYER });
    const buyerToken = (await loginViaApi(buyerEmail, "DemoBuyer!2026")).accessToken;

    // Unauthorized role cannot perform admin operations
    const unauthAdmin = await apiRequest("/api/admin/properties", { token: buyerToken });
    expect(unauthAdmin.status).toBe(403);

    const loginPage = new LoginPage(page);
    await loginPage.goto();
    await loginPage.login(buyerEmail, "DemoBuyer!2026");
    await page.waitForURL("**/dashboard");

    await page.goto("/properties/prestige-luxury-residency");
    await page.getByRole("button", { name: /Save/i }).first().click();

    await page.getByRole("button", { name: "Contact Owner" }).click();
    await page.locator('#enquiry input[name="name"]').fill("Demo Buyer");
    await page.locator('#enquiry input[name="email"]').fill(buyerEmail);
    await page.locator('#enquiry input[name="phone"]').fill("+919876500001");
    await page.locator('#enquiry textarea[name="message"]').fill("Interested in Prestige Luxury Residency 3 BHK.");
    await page.getByRole("button", { name: /Send Enquiry to Seller/i }).click();
    await expect(page.getByText(/Your enquiry has been sent/i)).toBeVisible();
  });
});
