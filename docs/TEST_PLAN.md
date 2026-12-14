# Master Test Plan — EstateHub Elite

## 1. Objective
Validate functional correctness, database integrity, API contract compliance, security posture (OWASP Top 10), UI responsiveness, accessibility (WCAG), SEO metadata, and load performance of EstateHub Elite in an isolated test environment before declaring production readiness.

## 2. Isolated Test Environment
- **Test Database**: `estate_marketplace_test` on PostgreSQL 19 (`127.0.0.1:15432`)
- **Test Backend API**: `http://127.0.0.1:4100` (`NODE_ENV=test`, `EMAIL_PROVIDER=test`)
- **Test Frontend**: `http://127.0.0.1:3100` (`NEXT_PUBLIC_API_URL=http://127.0.0.1:4100`)
- Dev/production database (`estate_marketplace`) is never mutated by automated QA runs.

## 3. Test Scope & Strategy
| Layer | Tooling | Coverage |
|---|---|---|
| API Functional & Negative | `tsx --test` + `fetch` | All 54 route groups, Zod validation, 4xx/5xx handling, pagination, sorting, filtering |
| PostgreSQL Integration | `tsx --test` + `PrismaClient` + raw SQL | Schema tables, PK/FK/unique/not-null constraints, Decimal types, transactions, rollbacks, soft delete |
| Security (OWASP Top 10) | `tsx --test` + `npm audit` | SQLi, XSS payloads, RBAC/IDOR, token tampering, invalid file uploads, rate limiting, secret leakage |
| E2E User Journeys | Playwright (`chromium`) | 7 core business scenarios (Auth, Search, Developer Exploration, Admin Developer CRUD, Property Approval, Site Visit, RBAC) |
| UI, Responsive & A11y/SEO | Playwright + `@axe-core/playwright` | 6 viewports (`1920x1080`, `1440x900`, `1366x768`, `768x1024`, `390x844`, `360x800`), zero horizontal overflow, Axe WCAG scan, SEO tags/sitemap/robots |
| Performance & Load | Node HTTP Load Runner + k6 script | Baseline (1 VU), Normal (20 VU), Moderate (50 VU), Stress (ramp to 100 VU) measuring avg, p50, p90, p95, p99, RPS, error rate |
| Regression & CI/CD | GitHub Actions (`.github/workflows/qa-tests.yml`) | Automated lint, typecheck, unit, API, DB, security, Playwright E2E, production build, artifact upload |

## 4. Exit Criteria
- 100% of automated test suites executed with real database and HTTP calls.
- Zero unresolved P0 (Critical) or P1 (High) defects.
- API p95 < 500 ms (search p95 < 1000 ms) and < 1% error rate under normal load.
- Clean `npm run lint`, `npm run typecheck`, and `npm run build` on both backend and frontend.
