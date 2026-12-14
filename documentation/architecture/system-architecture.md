# High-Level System Architecture

```mermaid
flowchart TD
  USER[USER] --> FRONTEND[REACT / NEXT.JS FRONTEND]
  FRONTEND --> API[BACKEND REST API]

  API --> AUTH[AUTH SERVICE]
  API --> DEV[DEVELOPER SERVICE]
  API --> PROP[PROPERTY & PROJECT SERVICE]

  AUTH --> PG[(POSTGRESQL)]
  DEV --> PG
  PROP --> PG

  API --> FS[FILE STORAGE]
  FS --> MEDIA[IMAGES / DOCUMENTS]
```

## Request Lifecycle & Security Controls

1. Next.js 16 App Router renders SEO-friendly metadata, sitemaps, and responsive pages, communicating with the Express 5 REST API over JSON (`credentials: "include"`).
2. Express enforces Helmet security headers, strict CORS origins, process-local rate limiting, Zod request validation, JWT Bearer authentication, HttpOnly refresh token rotation, and RBAC permission checks.
3. Prisma ORM executes parameterized transactional queries against PostgreSQL (`estate_marketplace`), including advisory locks for site-visit slot conflict prevention and audit logging (`ActivityLog`).
4. Validated image uploads (`PNG`, `JPEG`, `WEBP` verified via magic bytes, max 5 MB) are stored under `UPLOADS_DIR` and served with `X-Content-Type-Options: nosniff`.
