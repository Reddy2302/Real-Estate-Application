# Manual & Functional Test Cases Inventory

| ID | Module | Test Case Summary | Expected Result |
|---|---|---|---|
| TC-HOME-01 | Home Page | Load `/`, verify logo, hero search, 5 featured developers, categories, cities, footer | HTTP 200, 0 console errors, all 5 developers rendered from DB |
| TC-AUTH-01 | Auth | Register new BUYER, verify email token, login, open `/dashboard`, logout | User verified, session issued, dashboard accessible, logout clears session |
| TC-AUTH-02 | Auth | Login with invalid password, empty fields, unverified email, duplicate email | Returns 400/401/403/409 with safe error message |
| TC-AUTH-03 | Auth | Forgot password & reset password flow | One-time token resets password and revokes prior refresh sessions |
| TC-PROP-01 | Property | Owner creates property with uploaded image; Admin approves & publishes | Starts `PENDING_APPROVAL`, becomes `PUBLISHED` & `verified: true` |
| TC-PROP-02 | Property | Boundary inputs (zero price, negative price, empty title, invalid image, >5MB) | API rejects with HTTP 400 validation error |
| TC-SRCH-01 | Search | Filter by city, locality, developer, project, type, budget, BHK, amenities, RERA, construction status | Results match PostgreSQL records; sort & pagination work |
| TC-DEV-01 | Developers | Verify DLF, Lodha, Godrej, Prestige, Oberoi names, HQ, logos, FY26 bookings | Exact DB values (`₹20,143 Cr`, `₹20,530 Cr`, `₹34,171 Cr`, `₹30,024 Cr`, `₹5,447 Cr`) |
| TC-DEV-02 | Developers | Admin creates developer, uploads logo, adds FY26 metric, edits developer | Persisted in PostgreSQL and visible on `/developers` & `/developers/[slug]` |
| TC-PROJ-01 | Projects | Admin creates project linked to developer, associates property, displays units | Developer -> Project -> Property hierarchy renders on profile & project pages |
| TC-ENQ-01 | Enquiries | Submit property enquiry & developer enquiry; admin assigns & updates status | Persisted in `Enquiry` & `EnquiryActivity`; notifications created |
| TC-VIS-01 | Site Visits | Customer schedules visit; concurrent double-booking on same slot rejected (409); cancel visit | Advisory lock prevents conflict; status updates cleanly |
| TC-RBAC-01 | Security | Buyer/Owner attempts `/api/admin/*` or edits another user's property | Returns HTTP 403 Forbidden |
| TC-SEC-01 | Security | SQLi, XSS payloads, invalid file magic bytes, tampered JWT | Rejected safely without stack traces or DB leaks |
| TC-UI-01 | Responsive | Check 6 viewports (`1920x1080` down to `360x800`) | Zero horizontal overflow, accessible navigation & buttons |
| TC-A11Y-01 | Accessibility | Run axe-core on `/`, `/developers`, `/developers/godrej-properties`, `/search`, `/login` | Zero critical/serious WCAG violations |
