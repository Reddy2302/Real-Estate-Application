# Database ER Diagram

Derived directly from `backend/prisma/schema.prisma`.

```mermaid
erDiagram
  USER {
    string id PK
    string email UK
    string phone UK
    enum role
    boolean emailVerified
    boolean suspended
  }
  ROLE_DEFINITION {
    string id PK
    enum code UK
    string name
  }
  PERMISSION {
    string id PK
    string key UK
    string module
  }
  DEVELOPER {
    string id PK
    string name UK
    string slug UK
    string headquarters
    string primarySegment
    boolean verified
    boolean featured
  }
  DEVELOPER_METRIC {
    string id PK
    string developerId FK
    string financialYear
    string metricType
    string displayValue
    decimal numericValue
    string source
    datetime reportingDate
    datetime asOfDate
  }
  PROJECT {
    string id PK
    string slug UK
    string developerId FK
    enum projectType
    enum constructionStatus
    string reraNumber
    decimal minPrice
    decimal maxPrice
  }
  PROPERTY {
    string id PK
    string slug UK
    string ownerId FK
    string localityId FK
    string developerId FK
    string projectId FK
    enum transactionType
    enum status
    decimal price
    string reraNumber
  }
  PROPERTY_IMAGE {
    string id PK
    string propertyId FK
    string url
    boolean isCover
  }
  AMENITY {
    string id PK
    string name UK
  }
  FAVOURITE {
    string userId PK_FK
    string propertyId PK_FK
  }
  SAVED_SEARCH {
    string id PK
    string userId FK
    json queryParams
  }
  RECENTLY_VIEWED {
    string userId PK_FK
    string propertyId PK_FK
    datetime viewedAt
  }
  ENQUIRY {
    string id PK
    enum enquiryType
    string propertyId FK
    string developerId FK
    string projectId FK
    string userId FK
    string assignedToId FK
    enum status
  }
  PROPERTY_VISIT {
    string id PK
    string propertyId FK
    string userId FK
    datetime date
    string timeSlot
    enum status
  }
  REVIEW {
    string id PK
    string propertyId FK
    string projectId FK
    string developerId FK
    boolean isTestimonial
    boolean approved
  }
  ACTIVITY_LOG {
    string id PK
    string actorId FK
    string action
    string entityType
    string entityId
  }

  USER ||--o{ PROPERTY : owns
  USER ||--o{ FAVOURITE : saves
  USER ||--o{ SAVED_SEARCH : creates
  USER ||--o{ RECENTLY_VIEWED : views
  USER ||--o{ ENQUIRY : submits
  USER ||--o{ PROPERTY_VISIT : schedules
  USER ||--o{ ACTIVITY_LOG : performs
  ROLE_DEFINITION ||--o{ PERMISSION : grants
  DEVELOPER ||--o{ DEVELOPER_METRIC : reports
  DEVELOPER ||--o{ PROJECT : builds
  DEVELOPER ||--o{ PROPERTY : associated_with
  DEVELOPER ||--o{ ENQUIRY : receives
  PROJECT ||--o{ PROPERTY : contains
  PROJECT ||--o{ ENQUIRY : receives
  PROPERTY ||--o{ PROPERTY_IMAGE : has
  PROPERTY ||--o{ AMENITY : includes
  PROPERTY ||--o{ FAVOURITE : saved_by
  PROPERTY ||--o{ ENQUIRY : receives
  PROPERTY ||--o{ PROPERTY_VISIT : hosts
```
