# QA Application Analysis — EstateHub Elite

## 1. Application Architecture

EstateHub Elite is a full-stack real estate marketplace and developer intelligence platform built on a decoupled client-server architecture:
- **Frontend (`frontend/`)**: Next.js 16.5.1 App Router (React 19.3.1, TypeScript, Tailwind CSS 4) with `cacheComponents` and `partialPrefetching` enabled, communicating with the REST API over JSON (`credentials: "include"`).
- **Backend (`backend/`)**: Express 5.3.0 REST API (TypeScript) organized into modular routes, middleware, services, serializers, and Prisma ORM (`@prisma/client` 6.19.1).
- **Database**: PostgreSQL 19 (`estate_marketplace` for dev, `estate_marketplace_test` for isolated QA execution).
- **Media Storage**: Validated local disk storage (`backend/uploads` via `POST /api/uploads` with PNG/JPEG/WEBP magic-byte verification, max 5 MB) plus static SVG brand assets under `frontend/public/developers/`.

## 2. Technology Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 16.5.1, React 19.3.1, TypeScript, Tailwind CSS 4, Lucide React |
| Backend | Node.js v26.13.1, Express 5.3.0, Zod 4.6.7, bcryptjs 3.0.3, jsonwebtoken 9.0.3, Helmet 8.3.0, CORS |
| Database / ORM | PostgreSQL 19, Prisma 6.19.1 |
| QA & Automation | Playwright (`@playwright/test`), `@axe-core/playwright`, Node.js `node:test`, `tsx` |

## 3. Application Modules & User Roles

### Modules
1. **Home & Discovery (`/`)**: Hero search bar, India's Leading Real Estate Developers section, Curated Properties, Featured Listing spotlight, Recently Added Projects, Categories, Amenities, Popular Cities, Testimonials, Market Insights.
2. **Developer Module (`/developers`, `/developers/[slug]`)**: Dynamic registry of DLF Limited, Lodha Developers, Godrej Properties, Prestige Estates Projects, Oberoi Realty, company-reported FY26 sales bookings, categorized projects, available units, gallery lightbox, and developer enquiry desk.
3. **Project Module (`/projects`, `/projects/[slug]`)**: Project directory, RERA details, construction status, amenities, unit inventory, Google Maps embed, and project enquiry.
4. **Property Search & Details (`/search`, `/property/[slug]`)**: 15+ backend-driven filters, 5 sort modes, Saved Searches, Property Comparison, Grid/Map toggle, multi-image gallery, technical specs, Google Maps directions, Contact Owner, Site Visit scheduling, Callback requests.
5. **Authentication & RBAC (`/register`, `/login`, `/verify-email`, `/forgot-password`, `/reset-password`)**: 6-role RBAC (`BUYER`, `OWNER`, `AGENT`, `DEVELOPER`, `ADMIN`, `SUPER_ADMIN`), JWT Bearer + HttpOnly rotating refresh cookies.
6. **User Dashboard (`/dashboard`, `/post-property`)**: Overview, Listings (add/edit/image upload/availability), My Projects, Saved Properties, Saved Searches, Recently Viewed, Enquiries, Site Visits, Notifications, Profile & Password.
7. **Admin Dashboard (`/dashboard`)**: 6 modules — Developers & Financial Metrics, Properties & Approvals, Projects, Users & RBAC, Enquiries & Site Visits, Content & SEO (Banners, Testimonials, Blog, SEO).

## 4. API Endpoint Inventory (54 Endpoints)

- **Health & Media**: `GET /api/health`, `POST /api/uploads`
- **Auth & Profile**: `POST /api/auth/register`, `POST /api/auth/verification/resend`, `POST /api/auth/verify-email`, `POST /api/auth/forgot-password`, `POST /api/auth/reset-password`, `POST /api/auth/login`, `POST /api/auth/refresh`, `POST /api/auth/logout`, `GET /api/auth/me`, `POST /api/auth/change-password`, `GET /api/profile`, `PUT /api/profile`
- **Developers & Projects**: `GET /api/developers`, `GET /api/developers/:id`, `GET /api/developers/:id/projects`, `GET /api/developers/:id/metrics`, `GET /api/projects`, `GET /api/projects/mine`, `GET /api/projects/:id`, `POST /api/projects`
- **Properties & Search**: `GET /api/properties`, `GET /api/properties/search`, `GET /api/properties/featured`, `GET /api/properties/mine`, `GET /api/properties/recently-viewed`, `GET /api/properties/:id`, `GET /api/properties/:id/similar`, `GET /api/search/suggestions`, `GET /api/locations`, `GET /api/agents`, `POST /api/properties`, `PUT /api/properties/:id`, `PATCH /api/properties/:id/availability`, `DELETE /api/properties/:id`
- **Engagement & CMS**: `POST /api/enquiries`, `GET /api/enquiries`, `GET /api/enquiries/my`, `GET /api/enquiries/:id`, `POST/GET/PATCH/DELETE /api/visits`, `GET/POST/DELETE /api/favourites` (& `/api/favorites`), `GET/POST/DELETE /api/saved-searches`, `GET/POST/DELETE /api/comparisons`, `GET/PATCH /api/notifications`, `GET /api/content/home`, `GET /api/content/blog`, `GET /api/content/blog/:slug`, `GET /api/content/seo`, `POST /api/reviews`, `POST /api/contact`, `POST /api/payments/*` (explicit 501/503 unconfigured stubs)
- **Admin (`/api/admin/*`)**: Dashboard KPIs, Developer CRUD & Metrics, Property Moderation & Featuring, Project CRUD, Roles & User Status/Role/Permissions, Enquiries Status/Assign/Notes, Visit Moderation, Contact Messages, CMS Banners/Reviews/Blogs/SEO, Audit Logs.

## 5. Database Tables (30 Tables)

`User`, `RoleDefinition`, `Permission`, `RolePermission`, `UserRoleAssignment`, `UserPermissionOverride`, `RefreshSession`, `UserProfile`, `PasswordResetToken`, `EmailVerificationToken`, `AgentProfile`, `Developer`, `DeveloperMetric`, `Project`, `ProjectImage`, `City`, `Locality`, `Property`, `Amenity`, `PropertyAmenity`, `PropertyImage`, `PropertyVideo`, `PropertyDocument`, `Favourite`, `SavedSearch`, `RecentlyViewedProperty`, `PropertyComparison`, `Enquiry`, `EnquiryMessage`, `EnquiryActivity`, `PropertyVisit`, `Review`, `Notification`, `SubscriptionPlan`, `Subscription`, `Payment`, `PropertyReport`, `ActivityLog`, `CmsBanner`, `BlogPost`, `SeoConfig`, `ApplicationSetting`, `ContactMessage`.

## 6. External Integrations & Technical Risks

- **Email Delivery**: Resend API (`EMAIL_PROVIDER=resend`) or development console/test capture (`EMAIL_PROVIDER=console`/`test`).
- **Google Maps**: Embedded iframe + directions link (optional `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`).
- **Razorpay**: Stubbed (`501`/`503`) until merchant keys and verification are implemented.
- **Identified Technical Risks**:
  1. Process-local in-memory rate limiting resets across restarts and is not shared across multiple API nodes.
  2. Next.js 16 `cacheComponents` requires `<Suspense>` around `useParams()` / `useSearchParams()` in client components to avoid prerender failures.
  3. Decimal serialization between Prisma (`Decimal(18,2)`) and JSON must consistently return numbers without precision loss or `NaN`.
  4. Advisory locks on site-visit booking must prevent concurrent double-booking under load.
