# System Architecture

EstateHub Elite is a full-stack real estate marketplace powered by a Next.js 16 App Router frontend, a modular Express 5 REST API, and PostgreSQL 19 via Prisma ORM.

```mermaid
flowchart TD
  User[Buyer / Owner / Agent / Developer / Admin] --> Web[Next.js 16 Frontend :3000]
  Web -->|HTTPS / JSON REST + HttpOnly Refresh Cookies| API[Express 5 REST API :4000]

  subgraph Backend Services
    API --> AuthService[Auth & RBAC Service]
    API --> DevService[Developer & Metrics Service]
    API --> PropService[Property, Project & Search Service]
    API --> EngageService[Enquiries, Visits, Saved Searches & CMS]
    API --> UploadService[Validated Image Upload Service]
  end

  AuthService --> DB[(PostgreSQL 19 / Prisma)]
  DevService --> DB
  PropService --> DB
  EngageService --> DB
  UploadService --> Storage[(File Storage /uploads)]
  Storage --> Media[Images / Developer Logos / Project Galleries]
```

## Developer-to-Project-to-Property Hierarchy

```mermaid
flowchart LR
  D[Developer e.g. Godrej Properties] -->|1 : N| M[DeveloperMetric: FY26 Sales Bookings]
  D -->|1 : N| P[Project e.g. Residential / Commercial]
  P -->|1 : N| U[Property Units]
  D -->|1 : N| U
  U -->|1 : N| I[PropertyImage / Amenities]
  U -->|1 : N| E[Enquiry / Site Visit]
```

## Diagrams

- [High-Level System Architecture](architecture/system-architecture.md)
- [Backend Architecture](architecture/backend-architecture.md)
- [Frontend Architecture](architecture/frontend-architecture.md)
- [Database ER Diagram](architecture/database-er-diagram.md)
- [Authentication Flow](architecture/authentication-flow.md)
- [Property Listing Workflow](architecture/property-listing-workflow.md)
- [Deployment Architecture](architecture/deployment-architecture.md)
