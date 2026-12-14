# EstateHub Elite — Full-Stack Real Estate Platform

A production-ready real estate discovery, developer intelligence, and property marketplace built with **Next.js 16 (App Router, React 19, TypeScript, Tailwind CSS 4)**, **Express 5 (TypeScript)**, and **PostgreSQL 19 + Prisma 6**.

## Key Features

- **India's Leading Real Estate Developers (`/developers`, `/developers/[slug]`)**:
  - Database-backed profiles for **DLF Limited**, **Lodha Developers**, **Godrej Properties**, **Prestige Estates Projects**, and **Oberoi Realty**.
  - Displays headquarters, primary business segments, operating corridors, verified badges, company-reported **FY26 Sales Bookings** (with source & reporting date, strictly distinguished from accounting revenue), dynamic residential/commercial project sections, available units, project gallery, and developer enquiry desk.
  - Fully editable through the Admin Dashboard without code changes.
- **Projects & Properties Discovery (`/projects`, `/projects/[slug]`, `/search`, `/property/[slug]`)**:
  - Advanced backend-driven filters (city, state, locality, area, landmark, transaction type, property type, budget, BHK, bathrooms, carpet/built-up area, furnishing, construction status, new projects, developer, RERA number, amenities, availability) + 5 sort modes + Saved Searches + Grid/Map toggle.
  - Rich property details page with multi-image gallery & lightbox, full technical specifications, Google Maps integration & site visit directions, developer & project links, seller card, Contact Owner, Schedule Site Visit, Request Callback, Save, Share, and Similar Properties.
- **Authentication, RBAC & Dashboards (`/login`, `/register`, `/dashboard`, `/post-property`)**:
  - 6-role RBAC (`SUPER_ADMIN`, `ADMIN`, `OWNER`, `AGENT`, `DEVELOPER`, `BUYER`) with granular permissions, JWT access tokens, HttpOnly rotating refresh sessions, email verification, and password reset.
  - Customer/Seller/Developer dashboard (Saved properties, Saved searches, Recently viewed, Enquiries, Site visits, Notifications, Listings, My Projects, Profile & Password).
  - 6-module Enterprise Admin Dashboard (Developers & Financial Metrics, Properties & Approvals, Projects, Users & RBAC, Enquiries & Site Visits, Content/Banners/Testimonials/Blog/SEO).
- **SEO & Production Readiness**:
  - Dynamic `generateMetadata`, Open Graph, canonical URLs, JSON-LD (`WebSite`, `Organization`, `RealEstateListing`), `sitemap.xml`, `robots.txt`, Dockerfiles, `docker-compose.yml`, GitHub Actions CI, and backup/recovery runbooks.

## Architecture

```mermaid
flowchart TD
  USER[USER] --> FRONTEND[Next.js 16 Frontend]
  FRONTEND --> API[Express 5 REST API]
  API --> AUTH[Auth & RBAC Service]
  API --> DEV[Developer & Metrics Service]
  API --> PROP[Property & Project Service]
  AUTH --> PG[(PostgreSQL)]
  DEV --> PG
  PROP --> PG
  API --> FS[Validated File Storage /uploads]
```

See [System Architecture](documentation/SYSTEM_ARCHITECTURE.md), [Database ER Diagram](documentation/architecture/database-er-diagram.md), [API Documentation](documentation/API_DOCUMENTATION.md), and [Deployment Guide](documentation/DEPLOYMENT_GUIDE.md).

## Running Locally

### Prerequisites
- Node.js 22+
- PostgreSQL 17+ running locally (`backend/.env` configured with `DATABASE_URL`)

### 1. Database Migration & Repeatable Seed

```powershell
cd backend
npm install
npx prisma generate
npx prisma migrate deploy
npm run prisma:seed
```

To bootstrap a Super Admin during seeding, set `SUPER_ADMIN_EMAIL` and `SUPER_ADMIN_PASSWORD` (20+ chars) in `backend/.env` before running `npm run prisma:seed`.

### 2. Start Backend & Frontend

```powershell
# Terminal 1
cd backend
npm run dev

# Terminal 2
cd frontend
npm install
npm run dev
```

- Frontend: `http://localhost:3000`
- Backend API: `http://localhost:4000`

## Testing & Verification

```powershell
# Backend tests & TypeScript build
cd backend
npm test
npm run build

# Frontend lint, typecheck, unit tests & production build
cd frontend
npm run lint
npm run typecheck
npm test
npm run build
```

## Production Deployment

Docker Compose (`docker-compose.yml`) and Render (`render.yaml`) configurations are included. See [Deployment Guide](documentation/DEPLOYMENT_GUIDE.md) for environment variables, migrations, and `pg_dump`/`pg_restore` backup procedures.
