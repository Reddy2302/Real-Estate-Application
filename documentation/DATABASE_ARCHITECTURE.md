# Database Architecture

## Overview

EstateHub Elite uses PostgreSQL 19 managed with Prisma ORM (`backend/prisma/schema.prisma`) and versioned migrations in `backend/prisma/migrations/`.

## Core & Upgraded Entities

1. **Identity & RBAC**: `User`, `UserProfile`, `AgentProfile`, `RoleDefinition`, `Permission`, `RolePermission`, `UserRoleAssignment`, `UserPermissionOverride`, `RefreshSession`, `PasswordResetToken`, `EmailVerificationToken`
2. **Developers & Financial Disclosures**: `Developer`, `DeveloperMetric` (stores `financialYear`, `metricType`, `metricName`, `displayValue`, `numericValue` as `Decimal(18,2)`, `isCompanyReported`, `source`, `reportingDate`, `asOfDate`)
3. **Projects & Inventory**: `Project`, `ProjectImage`, `City`, `Locality`, `Property`, `PropertyImage`, `PropertyVideo`, `PropertyDocument`, `Amenity`, `PropertyAmenity`
4. **Customer Engagement**: `Favourite`, `SavedSearch`, `RecentlyViewedProperty`, `PropertyComparison`, `Enquiry`, `EnquiryMessage`, `EnquiryActivity`, `PropertyVisit`, `Review`, `Notification`
5. **CMS, Audit & Monetization**: `CmsBanner`, `BlogPost`, `SeoConfig`, `ActivityLog`, `ContactMessage`, `SubscriptionPlan`, `Subscription`, `Payment`, `PropertyReport`, `ApplicationSetting`

## Key Relationships

- One `Developer` has multiple `DeveloperMetric` records and multiple `Project` records.
- One `Project` belongs to one `Developer` and contains multiple `Property` listings.
- One `Property` belongs to an owner (`User`), a `Locality` (`City`), and optionally a `Developer` and `Project`.
- Monetary values (`Property.price`, `Property.monthlyRent`, `Property.securityDeposit`, `Project.minPrice`, `Project.maxPrice`, `DeveloperMetric.numericValue`, `Payment.amount`, `SubscriptionPlan.price`) use `DECIMAL(18,2)`.
- Soft deletion (`deletedAt`) is implemented on `User`, `Developer`, `Project`, and `Property`.

See the [Database ER Diagram](architecture/database-er-diagram.md) and rollback script `backend/prisma/rollback_platform_upgrade.sql`.
