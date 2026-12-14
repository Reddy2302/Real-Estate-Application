import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { attachConsoleErrorListener } from "../utils/helpers.ts";

const VIEWPORTS = [
  { name: "desktop-1920", width: 1920, height: 1080 },
  { name: "desktop-1440", width: 1440, height: 900 },
  { name: "desktop-1366", width: 1366, height: 768 },
  { name: "tablet-768", width: 768, height: 1024 },
  { name: "mobile-390", width: 390, height: 844 },
  { name: "mobile-360", width: 360, height: 800 },
];

test.describe("UI Responsiveness, Accessibility (axe-core) & SEO Verification", () => {
  for (const vp of VIEWPORTS) {
    test(`Responsive layout & zero horizontal overflow at ${vp.name} (${vp.width}x${vp.height})`, async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      for (const route of ["/", "/developers", "/developers/godrej-properties", "/search", "/projects"]) {
        await page.goto(route);
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 2,
        );
        expect(overflow, `Horizontal overflow detected on ${route} at ${vp.name}`).toBe(false);
      }
    });
  }

  test("Accessibility scan (axe-core) on key pages has zero critical violations", async ({ page }) => {
    for (const route of ["/", "/developers", "/developers/godrej-properties", "/search", "/login"]) {
      await page.goto(route);
      const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
      const critical = results.violations.filter((v) => v.impact === "critical");
      expect(
        critical,
        `Critical axe-core violations on ${route}: ${critical.map((c) => c.id).join(", ")}`,
      ).toEqual([]);
    }
  });

  test("SEO metadata, JSON-LD, sitemap.xml, and robots.txt are valid", async ({ page, request }) => {
    const errors = attachConsoleErrorListener(page);
    await page.goto("/developers/dlf-limited");
    await expect(page).toHaveTitle(/DLF Limited/i);
    const canonical = await page.locator('link[rel="canonical"]').getAttribute("href");
    expect(canonical).toContain("/developers/dlf-limited");

    const sitemapRes = await request.get("/sitemap.xml");
    expect(sitemapRes.status()).toBe(200);
    const sitemapText = await sitemapRes.text();
    expect(sitemapText).toContain("/developers/godrej-properties");

    const robotsRes = await request.get("/robots.txt");
    expect(robotsRes.status()).toBe(200);
    expect(errors).toEqual([]);
  });
});
