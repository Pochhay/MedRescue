# MedRescue Relational Database & PostGIS Spatial Architecture

**Phase:** Phase 2 (Design & Prototyping)  
**Status:** Locked Specification for Implementation & Testing  

---

## 1. Schema Overview (3NF Compliance)

```mermaid
erDiagram
    users ||--o{ stores : "owns"
    users ||--o{ reservations : "places"
    stores ||--o{ inventory_batches : "stocks"
    stores ||--o{ reservations : "fulfills"
    categories ||--o{ products : "classifies"
    products ||--o{ inventory_batches : "instantiates"
    inventory_batches ||--o{ reservations : "allocates"

    users {
        uuid id PK
        varchar email UK
        varchar password_hash
        enum role
        int reliability_score
        timestamptz created_at
    }

    stores {
        uuid id PK
        uuid owner_id FK
        varchar name
        varchar license_number UK
        float latitude
        float longitude
        geometry location "Point, 4326"
        boolean is_verified
        float fulfillment_reliability
    }

    categories {
        uuid id PK
        enum code UK
        varchar name
        int default_safety_days
    }

    products {
        uuid id PK
        uuid category_id FK
        varchar name
        varchar active_ingredient
        decimal base_retail_price
        varchar barcode UK
        varchar registration_id
        boolean is_prohibited
    }

    inventory_batches {
        uuid id PK
        uuid store_id FK
        uuid product_id FK
        varchar batch_lot
        date expiry_date
        int available_stock
        int held_stock
        decimal unit_cost
        decimal current_discount_price
        enum status
    }

    reservations {
        uuid id PK
        uuid user_id FK
        uuid inventory_batch_id FK
        uuid store_id FK
        int reserved_quantity "strictly 1"
        decimal unit_price_at_hold
        enum status
        text qr_token_signature
        timestamptz expires_at
        timestamptz fulfilled_at
    }
```

---

## 2. PostGIS Spatial Architecture

### 2.1 Coordinate Invariants
* Storage type: PostGIS `geography(Point, 4326)`.
* Coordinates synced via database trigger `trg_sync_store_location`.
* Strict coordinate ordering: `ST_SetSRID(ST_MakePoint(longitude, latitude), 4326)::geography` — **Longitude first, Latitude second**.

### 2.2 Indexing Strategy
* Spatial index: `CREATE INDEX idx_stores_location_gist ON stores USING GIST (location);`
* Lease worker partial index: `CREATE INDEX idx_reservations_status_expires ON reservations(status, expires_at) WHERE status = 'HELD';`
* Foreign key indexes on all relations (`owner_id`, `category_id`, `store_id`, `product_id`, `user_id`, `inventory_batch_id`).

### 2.3 Hyper-Local Deal Discovery Query Pattern
```sql
SELECT 
    b.id AS batch_id,
    p.name AS product_name,
    p.active_ingredient,
    c.name AS category_name,
    s.id AS store_id,
    s.name AS store_name,
    s.latitude,
    s.longitude,
    b.current_discount_price,
    p.base_retail_price,
    ROUND(((p.base_retail_price - b.current_discount_price) / p.base_retail_price), 2) AS discount_rate,
    ROUND(ST_Distance(s.location, ST_SetSRID(ST_MakePoint(:user_lng, :user_lat), 4326)::geography)::numeric, 0) AS distance_meters,
    (
        0.45 * (1.0 - (ST_Distance(s.location, ST_SetSRID(ST_MakePoint(:user_lng, :user_lat), 4326)::geography) / :radius_meters))
        + 0.35 * ((p.base_retail_price - b.current_discount_price) / p.base_retail_price)
        + 0.20 * s.fulfillment_reliability
    ) AS ranking_score
FROM inventory_batches b
JOIN products p ON b.product_id = p.id
JOIN categories c ON p.category_id = c.id
JOIN stores s ON b.store_id = s.id
WHERE b.status = 'ACTIVE'
  AND b.available_stock > 0
  AND s.is_verified = true
  AND p.is_prohibited = false
  -- Mandatory GiST Index Bounding Box Filter (Hits idx_stores_location_gist directly)
  AND ST_DWithin(
      s.location,
      ST_SetSRID(ST_MakePoint(:user_lng, :user_lat), 4326)::geography,
      :radius_meters
  )
ORDER BY ranking_score DESC
LIMIT :limit OFFSET :offset;
```
