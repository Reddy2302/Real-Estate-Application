# Bug Report — EstateHub Elite

## Defect Summary

| Severity | Count | Fixed | Open |
|---|---|---|---|
| P0 — Critical | 0 | 0 | 0 |
| P1 — High | 1 | 1 | 0 |
| P2 — Medium | 0 | 0 | 0 |
| P3 — Low | 0 | 0 | 0 |

---

### BUG-001 (P1 — High) — Site Visit Booking Fails with HTTP 500 Due to Prisma `$queryRaw` on `void`-Returning Advisory Lock

- **Module**: Site Visits (`POST /api/visits`, `PATCH /api/visits/:id`, `PATCH /api/admin/visits/:id`)
- **Test Scenario**: `tests/api/enquiries/enquiries-visits.test.ts` — `Project -> Property -> Enquiry -> Assignment -> Site Visit conflict detection`
- **Steps to Reproduce**:
  1. Authenticate as a `BUYER` user.
  2. Submit `POST /api/visits` with a valid `propertyId`, future `date`, and `timeSlot` (`"11:00-12:00"`).
- **Expected Result**: HTTP `201 Created` with the created `PropertyVisit` record, and HTTP `409 Conflict` if an overlapping slot is already `APPROVED` or `SCHEDULED`.
- **Actual Result**: HTTP `500 Internal Server Error`.
- **Root Cause**: `lockVisitDay()` in `backend/src/routes/engagement.routes.ts` invoked `await tx.$queryRaw\`SELECT pg_advisory_xact_lock(hashtext(${lockKey}))\`;`. In PostgreSQL, `pg_advisory_xact_lock` returns `void`, and Prisma 6 `$queryRaw` throws `PrismaClientKnownRequestError`: `Failed to deserialize column of type 'void'`.
- **Recommended Fix**: Replace `tx.$queryRaw` with `tx.$executeRaw` in `lockVisitDay()` so Prisma executes the advisory lock without attempting to deserialize a `void` column.
- **Fix Applied**: Updated `backend/src/routes/engagement.routes.ts` line 248 (`tx.$executeRaw`), recompiled `backend`, restarted QA API server, and re-ran `test:api` (`11/11` passing, including visit creation, approval, 409 conflict detection, and cancellation).
- **Fix Status**: **VERIFIED FIXED**
