# API Test Execution Report

## Execution Summary
- **Runner**: `tsx --test tests/api/**/*.test.ts`
- **Target**: Isolated QA API (`http://127.0.0.1:4100`) backed by `estate_marketplace_test`
- **Total Suites**: 4 | **Total Tests**: 11 | **Passed**: 11 | **Failed**: 0 | **Pass Rate**: **100%**

## Results Breakdown

| Suite | Test Case | Status |
|---|---|---|
| Auth & Profile | `POST /api/auth/register` rejects duplicate email, short password, and invalid email | PASS |
| Auth & Profile | `POST /api/auth/login` validates credentials, empty fields, and issues rotating refresh cookie | PASS |
| Auth & Profile | `GET /api/auth/me` & `/api/profile` reject missing or tampered bearer tokens | PASS |
| Auth & Profile | `POST /api/auth/forgot-password` & `/api/auth/reset-password` validation | PASS |
| Developers | `GET /api/developers` returns all 5 featured developers with exact FY26 company-reported sales bookings & null marketCap | PASS |
| Developers | `GET /api/developers/:id`, `/projects`, and `/metrics` return full profile & 404 on unknown slug | PASS |
| Developers | Admin developer CRUD + metric `source`/`asOfDate` validation | PASS |
| Properties | `POST /api/uploads` accepts valid PNG and rejects invalid text payload | PASS |
| Properties | `POST /api/properties` boundary validation (zero/negative price, empty title, invalid price range) | PASS |
| Properties | Property lifecycle: create (`PENDING_APPROVAL`) -> approve (`PUBLISHED`) -> search filters & sorting -> mark `SOLD` -> archive | PASS |
| Projects, Enquiries & Visits | Project -> Property -> Enquiry -> Agent Assignment -> Site Visit advisory-lock conflict (`409`) -> Admin KPIs | PASS |
