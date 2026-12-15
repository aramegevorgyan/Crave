# Storage

A single DynamoDB table uses string keys pk and sk, a version v, a document data and optional epoch-second ttl. UTC instants and local calendar date/time are separate. Version checks protect transactions. The local adapter clones records and renames a temporary file in a single process. It is unsuitable for multiple writers across processes.

| Partition | Sort key | Purpose |
| --- | --- | --- |
| catalog | venue | Only changed venues and menus override the bundled seed |
| profiles, blocked, deleted | Cognito subject | Settings, recent history, favorites, account access and one-day revocation |
| sessions#subject | random ID | Decision state with no coordinates, one day |
| groups | invitation UUID | Private participants, restrictions, votes and final choice, one day |
| slots#venueYYYY-MM-DD | HH:mm | Used seats and optional capacity, one day after slot |
| lock#subject | date + time | Duplicate prevention through slot end |
| booking, books#subject, venue#ID, oversight | reservation ID | Primary record and transactional access paths, 90 days after slot |
| events#A, events#B, events#demo | UUID | Pseudonymous tasks and surveys, 90 days |
| feedback, audit | UUID | Optional responses and privileged actions, 90 days |

```mermaid
erDiagram
  PROFILE ||--o{ DECISION : selects
  PROFILE ||--o{ RESERVATION : requests
  RESTAURANT ||--o{ MEAL : serves
  RESTAURANT ||--o{ SLOT : offers
  SLOT ||--o{ RESERVATION : covers
  GROUP ||--|{ MEMBER : includes
  MEMBER ||--o| VOTE : casts
  DECISION ||--o{ EVENT : measures
```

Reads use GetItem or paginated partition queries. Admin overview and analytics assemble entire scoped partitions in memory. No table scan or secondary index is required for this scale. Split events by date and aggregate server-side before growth. Denormalized booking projections are written with their slot and unique key in one transaction. The idempotency key is hashed with the subject. Capacity changes, booking writes and releases check versions, with at most three bounded retries. Logical expiry is enforced while DynamoDB TTL removal is pending. Production synthesis enables point-in-time recovery. Restore to a new table, verify sample records, then switch configuration under a maintenance window.
