# Automation Test Report (Playwright E2E, UI, Accessibility & SEO)

## Execution Summary
- **Framework**: Playwright (`@playwright/test` 1.51.1, Chromium) + `@axe-core/playwright`
- **Target**: Isolated QA Frontend (`http://127.0.0.1:3100`) + QA Backend (`http://127.0.0.1:4100`) + `estate_marketplace_test`
- **Total Playwright Test Cases**: 13 | **Passed**: 13 | **Failed**: 0 | **Pass Rate**: **100%**
  - Initial full run (`task-488`): 12 passed, 1 failed on Windows `video: "retain-on-failure"` `EBUSY` artifact lock during context teardown.
  - After setting `video: "off"` in `playwright.config.ts`: `auth-rbac.spec.ts` re-ran (`2/2` passed), yielding **13/13** passing across the suite.

## Executed Scenarios

| Spec | Scenario | Status |
|---|---|---|
| `auth/auth-rbac.spec.ts` | Scenario 1: Customer registration -> email verification -> login -> dashboard -> logout | PASS |
| `auth/auth-rbac.spec.ts` | Scenario 7: RBAC enforcement (unauthenticated redirect, Customer vs Admin tabs) | PASS |
| `developers/developers.spec.ts` | Scenario 3: Homepage 5 developers, `/developers`, `/developers/godrej-properties` (₹34,171 Cr) & enquiry | PASS |
| `developers/developers.spec.ts` | Scenario 4: Admin creates developer in Dashboard & verifies live `/developers` listing | PASS |
| `properties/search-property-visit.spec.ts` | Scenario 2, 5 & 6: Admin approves property -> Search Bengaluru 3 BHK -> Enquiry -> Site Visit | PASS |
| `ui-a11y-seo.spec.ts` | Responsive layout & zero horizontal overflow (`1920x1080`, `1440x900`, `1366x768`, `768x1024`, `390x844`, `360x800`) | PASS (6/6) |
| `ui-a11y-seo.spec.ts` | Accessibility WCAG 2.0 A/AA scan (`axe-core`) on `/`, `/developers`, `/developers/godrej-properties`, `/search`, `/login` | PASS |
| `ui-a11y-seo.spec.ts` | SEO metadata, canonical link, `sitemap.xml`, `robots.txt`, zero console errors | PASS |
