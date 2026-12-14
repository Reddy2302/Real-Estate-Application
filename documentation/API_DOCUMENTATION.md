# API Documentation

Base URL (local): `http://localhost:4000`. All responses return JSON (`{ "success": true, "data": ... }` or `{ "success": false, "error": "..." }`).

## Health & Media

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/api/health` | Public | Verify API & PostgreSQL connectivity (`SELECT 1`) |
| POST | `/api/uploads` | Owner, Agent, Developer, Admin | Validate & store PNG/JPEG/WEBP images up to 5 MB |

## Authentication & Profile

| Method | Path | Access | Purpose |
|---|---|---|---|
| POST | `/api/auth/register` | Public | Register `BUYER`, `OWNER`, `AGENT`, or `DEVELOPER` |
| POST | `/api/auth/login` | Public | Authenticate & issue access token + HttpOnly refresh cookie |
| POST | `/api/auth/refresh` | Refresh cookie | Rotate refresh session |
| POST | `/api/auth/logout` | Refresh cookie | Revoke refresh session |
| POST | `/api/auth/verify-email` | Public | Verify account email token |
| POST | `/api/auth/verification/resend` | Public | Resend verification link |
| POST | `/api/auth/forgot-password` | Public | Send password reset email |
| POST | `/api/auth/reset-password` | Public | Reset password using one-time token |
| GET | `/api/auth/me` | Authenticated | Return current user & effective RBAC permissions |
| POST | `/api/auth/change-password` | Authenticated | Change password & revoke prior refresh sessions |
| GET / PUT | `/api/profile` | Authenticated | Read or update user & agent profile |

## Developers & Projects

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/api/developers` | Public | List active developers (`featured`, `verified`, `headquarters`, `city`, `segment`, `q`) |
| GET | `/api/developers/:id` | Public | Full developer profile, FY26 bookings, categorized projects, available properties, gallery |
| GET | `/api/developers/:id/projects` | Public | List verified projects for a developer |
| GET | `/api/developers/:id/metrics` | Public | List financial/operational metrics with source & reporting dates |
| GET | `/api/projects` | Public | Filter & search verified projects |
| GET | `/api/projects/mine` | Developer / Admin | List projects managed by the signed-in developer representative |
| GET | `/api/projects/:id` | Public / Optional auth | Project details, gallery, RERA, and associated properties |
| POST | `/api/projects` | Developer / Admin | Create a verified or pending project |

## Properties & Search

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/api/properties` & `/api/properties/search` | Public | Advanced filtering (city, state, locality, area, landmark, transactionType, category, bhk, bathrooms, min/maxPrice, min/maxArea, furnishing, readyToMove, underConstruction, newProjects, developer, reraNumber, amenities, availability) & sorting (`newest`, `price_asc`, `price_desc`, `updated`, `most_viewed`) |
| GET | `/api/properties/featured` | Public | Featured published listings |
| GET | `/api/properties/mine` | Owner, Agent, Developer, Admin | Listings owned by current user |
| GET | `/api/properties/recently-viewed` | Authenticated | User's recently viewed properties |
| GET | `/api/properties/:id` | Public / Optional auth | Property details (records view & recently viewed) |
| GET | `/api/properties/:id/similar` | Public | Similar published listings |
| GET | `/api/search/suggestions` | Public | Autocomplete cities, localities, developers, projects |
| GET | `/api/locations` | Public | Cities, amenities, and developers catalog |
| GET | `/api/agents` | Public | Verified real estate agents directory |
| POST | `/api/properties` | Owner, Agent, Developer, Admin | Create property listing |
| PUT | `/api/properties/:id` | Owner or Admin | Update property listing |
| PATCH | `/api/properties/:id/availability` | Owner or Admin | Mark listing `PUBLISHED`, `SOLD`, `RENTED`, `UNAVAILABLE`, or `ARCHIVED` |
| DELETE | `/api/properties/:id` | Owner or Admin | Soft-delete listing |

## Engagement, Favourites & CMS

| Method | Path | Access | Purpose |
|---|---|---|---|
| POST | `/api/enquiries` | Public / Optional auth | Submit Property, Callback, Developer, or Project enquiry |
| GET | `/api/enquiries` & `/api/enquiries/my` | Authenticated | List user's or assigned enquiries |
| GET | `/api/enquiries/:id` | Participant / Admin | Enquiry details & timeline |
| POST / GET / PATCH / DELETE | `/api/visits` & `/api/visits/:id` | Authenticated | Schedule, list, reschedule, or cancel site visits |
| GET / POST / DELETE | `/api/favourites` & `/api/favorites` | Authenticated | Manage saved properties |
| GET / POST / DELETE | `/api/saved-searches` | Authenticated | Manage saved search filters |
| GET / POST / DELETE | `/api/comparisons` | Authenticated | Manage side-by-side property comparison |
| GET / PATCH | `/api/notifications` | Authenticated | Read & mark notifications |
| GET | `/api/content/home`, `/api/content/blog`, `/api/content/seo` | Public | Dynamic banners, testimonials, blog insights, and SEO metadata |
| POST | `/api/contact` | Public | Submit general contact message |

## Admin Endpoints (`/api/admin/*`)

Requires `ADMIN` or `SUPER_ADMIN` role (`PATCH /api/admin/users/:id/role` restricts `ADMIN` role assignment to `SUPER_ADMIN`):
- `GET /api/admin/dashboard`
- `GET / POST /api/admin/developers`, `PUT / DELETE /api/admin/developers/:id`, `PATCH /api/admin/developers/:id/featured`, `POST / DELETE /api/admin/developers/:id/metrics`
- `GET /api/admin/properties`, `PATCH /api/admin/properties/:id/status`, `PATCH /api/admin/properties/:id/featured`
- `GET / POST /api/admin/projects`, `PUT / DELETE /api/admin/projects/:id`
- `GET /api/admin/roles`, `GET /api/admin/users`, `PATCH /api/admin/users/:id/status`, `PATCH /api/admin/users/:id/role`, `PUT /api/admin/users/:id/permissions`
- `GET /api/admin/enquiries`, `PATCH /api/admin/enquiries/:id/status`, `PATCH /api/admin/enquiries/:id/assign`, `POST /api/admin/enquiries/:id/notes`
- `PATCH /api/admin/visits/:id`, `GET / PATCH /api/admin/contact-messages`
- `GET / POST / PUT / DELETE /api/admin/cms/banners`, `/api/admin/cms/reviews`, `/api/admin/cms/blogs`, `GET / PUT /api/admin/cms/seo`
- `GET /api/admin/audit-logs`
