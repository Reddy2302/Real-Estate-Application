# Security Test Report (OWASP Top 10 & Dependency Audit)

## Automated Security Suite (`npm run test:security`)
- **Total Tests**: 4 | **Passed**: 4 | **Failed**: 0 | **Pass Rate**: **100%**

| Check | Outcome | Evidence |
|---|---|---|
| SQL Injection | PASS | `' OR 1=1 --` and `DROP TABLE` payloads in search/login safely parameterized by Prisma or rejected (`400`). |
| IDOR & Broken Access Control | PASS | Buyer attempting `PUT /api/properties/:id` on another owner's property or `GET /api/admin/users` receives `403 Forbidden`. |
| Security Headers & Error Handling | PASS | `X-Powered-By` stripped, `X-Content-Type-Options: nosniff` present, malformed JSON returns `400` without Prisma/stack traces, `passwordHash` never serialized. |
| Rate Limiting | PASS | Public submission endpoint enforces `429 Too Many Requests` with `Retry-After` header once threshold is exceeded. |

## Dependency Vulnerability Audit (`npm audit --omit=dev`)
- **Frontend (`frontend/`)**: **0 vulnerabilities**.
- **Backend (`backend/`)**: **4 high-severity transitive findings** inside `prisma` CLI / `@prisma/config` (`deepmerge-ts <8.0.0`, `effect <=3.22.0`), which are CLI/schema-engine dependencies (upgrading requires breaking `prisma@7.x` major bump). Runtime Express dependencies (`express`, `helmet`, `cors`, `jsonwebtoken`, `bcryptjs`, `zod`) reported **0** audit findings.
