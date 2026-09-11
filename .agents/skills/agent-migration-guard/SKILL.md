---
name: agent-migration-guard
description: >-
  Validates every database migration file (Prisma raw SQL or standalone SQL). Flags dropped GiST indexes,
  missing spatial constraints, coordinate ordering mistakes (ST_MakePoint longitude vs latitude), unindexed
  foreign keys, and unsafe schema alterations before execution.
---

# Agent Migration Guard

`agent-migration-guard` serves as an automated database migration auditor for MedRescue. Because Prisma cannot natively create or manage PostGIS GiST indexes, spatial columns and GiST index definitions are maintained in raw SQL migration scripts (`prisma/migrations/`). This skill ensures every migration adheres to PostGIS and performance guardrails.

## Migration Audit Checklist

Whenever a migration is created or modified in `prisma/migrations/` or `migrations/`, run this checklist against the migration SQL:

### 1. Spatial Geometry & PostGIS Standards
- [ ] **Geometry Definition:** Columns storing coordinates must use PostGIS `geometry(Point, 4326)`.
- [ ] **GiST Index Mandatory:** Every spatial column must have an explicit GiST index:
  ```sql
  CREATE INDEX IF NOT EXISTS idx_store_location_gist ON stores USING GIST (location);
  CREATE INDEX IF NOT EXISTS idx_pharmacy_location_gist ON pharmacies USING GIST (location);
  ```
- [ ] **Coordinate Ordering:** Verify all calls to `ST_MakePoint` or `ST_SetSRID` strictly follow `(longitude, latitude)` ordering:
  ```sql
  -- CORRECT: Longitude first, Latitude second
  ST_SetSRID(ST_MakePoint(longitude, latitude), 4326)

  -- VIOLATION: Latitude first will produce inverted coordinates
  ST_SetSRID(ST_MakePoint(latitude, longitude), 4326)
  ```
- [ ] **Bounding Box Filtering:** Any spatial search query or function must enforce `ST_DWithin` bounding box condition prior to calculating distance or rank scores:
  ```sql
  WHERE ST_DWithin(s.location, ST_SetSRID(ST_MakePoint(:user_lng, :user_lat), 4326)::geography, :radius_meters)
  ```

### 2. Foreign Key & Index Integrity
- [ ] **Unindexed Foreign Keys:** Every foreign key column (e.g., `store_id`, `listing_id`, `batch_id`, `user_id`) must have a corresponding btree index to prevent table scans during JOINs and cascade operations:
  ```sql
  CREATE INDEX IF NOT EXISTS idx_inventory_store_id ON inventory(store_id);
  CREATE INDEX IF NOT EXISTS idx_reservations_listing_id ON reservations(listing_id);
  ```
- [ ] **Reservation Indexing:** Ensure queries filtering on expired reservations have composite index:
  ```sql
  CREATE INDEX IF NOT EXISTS idx_reservations_status_expires ON reservations(status, expires_at)
  WHERE status = 'HELD';
  ```

### 3. Concurrency & Safety Checks
- [ ] **No Unsafe Table Rewrites:** Avoid setting `NOT NULL` on existing columns with data without a default value.
- [ ] **Transaction Wrapping:** Ensure the migration executes inside `BEGIN; ... COMMIT;`.
- [ ] **Down Migration / Rollback:** Verify that a reversible rollback plan exists or rollback comments are included.

## Execution Steps

1. **Inspect Migration Files:**
   Read all SQL files in `prisma/migrations/` or active migration pull requests.
2. **Scan for Violations:**
   Run regex checks for:
   - Missing GiST index after `geometry` column creation.
   - `ST_MakePoint(lat, lng)` order inversions.
   - Foreign keys without `CREATE INDEX`.
3. **Report Findings:**
   Provide a structured report highlighting:
   - **PASS**: Compliant spatial and relational structures.
   - **WARNING**: Potential performance pitfalls (e.g. missing partial indexes).
   - **BLOCKING**: Dropped GiST indexes, coordinate ordering inversion, or unindexed foreign keys.
