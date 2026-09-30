-- MedRescue Initial PostGIS & 3NF Relational Schema Migration
-- Migration Guard Checklist: PostGIS Extension, GiST Index, Longitude-Latitude order, FK Indexes

BEGIN;

-- 1. Enable Required Extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "postgis";

-- 2. Create Enums
CREATE TYPE "Role" AS ENUM ('CUSTOMER', 'STORE_STAFF', 'ADMIN');
CREATE TYPE "CategoryCode" AS ENUM ('CAT_A', 'CAT_B', 'CAT_C', 'CAT_D');
CREATE TYPE "InventoryStatus" AS ENUM ('ACTIVE', 'DELISTED_EXPIRED', 'SOLD_OUT');
CREATE TYPE "ReservationStatus" AS ENUM ('HELD', 'FULFILLED', 'EXPIRED_RELEASED', 'CANCELLED_BY_USER', 'VOIDED_BY_STORE');

-- 3. Users Table
CREATE TABLE "users" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "email" VARCHAR(255) NOT NULL UNIQUE,
    "password_hash" VARCHAR(255) NOT NULL,
    "role" "Role" NOT NULL DEFAULT 'CUSTOMER',
    "reliability_score" INT NOT NULL DEFAULT 100 CHECK ("reliability_score" >= 0 AND "reliability_score" <= 100),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW(),
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW()
);

CREATE INDEX "idx_users_role" ON "users"("role");
CREATE INDEX "idx_users_reliability_score" ON "users"("reliability_score");

-- 4. Stores Table
CREATE TABLE "stores" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "owner_id" UUID NOT NULL REFERENCES "users"("id") ON DELETE RESTRICT,
    "name" VARCHAR(255) NOT NULL,
    "license_number" VARCHAR(100) NOT NULL UNIQUE,
    "license_pdf_url" VARCHAR(500),
    "address" TEXT NOT NULL,
    "latitude" DOUBLE PRECISION NOT NULL,
    "longitude" DOUBLE PRECISION NOT NULL,
    "location" geography(Point, 4326),
    "phone" VARCHAR(50) NOT NULL,
    "operating_hours" JSONB NOT NULL DEFAULT '{}',
    "is_verified" BOOLEAN NOT NULL DEFAULT false,
    "fulfillment_reliability" DOUBLE PRECISION NOT NULL DEFAULT 0.80,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW(),
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW()
);

CREATE INDEX "idx_stores_owner_id" ON "stores"("owner_id");
CREATE INDEX "idx_stores_is_verified" ON "stores"("is_verified");

-- Mandatory GiST Spatial Index on Point geography (enables index scan for meter-based ST_DWithin)
CREATE INDEX "idx_stores_location_gist" ON "stores" USING GIST ("location");

-- Trigger to auto-generate PostGIS Geography Point from longitude and latitude
-- Guardrail: ST_MakePoint(longitude, latitude) strictly enforced
CREATE OR REPLACE FUNCTION sync_store_location_point()
RETURNS TRIGGER AS $$
BEGIN
    NEW.location := ST_SetSRID(ST_MakePoint(NEW.longitude, NEW.latitude), 4326)::geography;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_sync_store_location
BEFORE INSERT OR UPDATE OF "longitude", "latitude" ON "stores"
FOR EACH ROW
EXECUTE FUNCTION sync_store_location_point();

-- 5. Categories Table
CREATE TABLE "categories" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "code" "CategoryCode" NOT NULL UNIQUE,
    "name" VARCHAR(100) NOT NULL,
    "default_safety_days" INT NOT NULL,
    "description" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW()
);

-- Seed Initial TSSG Categories
INSERT INTO "categories" ("code", "name", "default_safety_days", "description") VALUES
('CAT_A', 'Multi-Dose Oral OTC', 30, 'Analgesics, antihistamines, oral antacids. Minimum 30d safety window.'),
('CAT_B', 'Ophthalmic & Otic Drops', 60, 'Sterile eye and ear formulations. Rapid sterility loss 28d post-puncture.'),
('CAT_C', 'Topical & Cosmeceuticals', 14, 'Dermatological creams, hydrocortisone, sunscreens. 14d safety window.'),
('CAT_D', 'Single-Dose Packaged Supplies', 7, 'Sterile bandages, gauze, single-use saline ampoules. 7d safety window.');

-- 6. Products Table
CREATE TABLE "products" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "category_id" UUID NOT NULL REFERENCES "categories"("id") ON DELETE RESTRICT,
    "name" VARCHAR(255) NOT NULL,
    "active_ingredient" VARCHAR(255) NOT NULL,
    "dosage_form" VARCHAR(100) NOT NULL,
    "standard_course_days" INT NOT NULL DEFAULT 7,
    "base_retail_price" DECIMAL(10, 2) NOT NULL,
    "barcode" VARCHAR(50) NOT NULL UNIQUE,
    "registration_id" VARCHAR(100) NOT NULL,
    "is_prohibited" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW(),
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW()
);

CREATE INDEX "idx_products_category_id" ON "products"("category_id");
CREATE INDEX "idx_products_active_ingredient" ON "products"("active_ingredient");
CREATE INDEX "idx_products_registration_id" ON "products"("registration_id");

-- 7. Inventory Batches Table
CREATE TABLE "inventory_batches" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "store_id" UUID NOT NULL REFERENCES "stores"("id") ON DELETE RESTRICT,
    "product_id" UUID NOT NULL REFERENCES "products"("id") ON DELETE RESTRICT,
    "batch_lot" VARCHAR(100) NOT NULL,
    "expiry_date" DATE NOT NULL,
    "total_stock" INT NOT NULL DEFAULT 0 CHECK ("total_stock" >= 0),
    "available_stock" INT NOT NULL DEFAULT 0 CHECK ("available_stock" >= 0),
    "held_stock" INT NOT NULL DEFAULT 0 CHECK ("held_stock" >= 0),
    "unit_cost" DECIMAL(10, 2) NOT NULL,
    "current_discount_price" DECIMAL(10, 2) NOT NULL,
    "status" "InventoryStatus" NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW(),
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_inventory_batches_stock_balance CHECK ("available_stock" + "held_stock" <= "total_stock")
);

CREATE INDEX "idx_inventory_batches_store_id" ON "inventory_batches"("store_id");
CREATE INDEX "idx_inventory_batches_product_id" ON "inventory_batches"("product_id");
CREATE INDEX "idx_inventory_batches_expiry_date" ON "inventory_batches"("expiry_date");
CREATE INDEX "idx_inventory_batches_status" ON "inventory_batches"("status");

-- 8. Reservations Table
CREATE TABLE "reservations" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL REFERENCES "users"("id") ON DELETE RESTRICT,
    "inventory_batch_id" UUID NOT NULL REFERENCES "inventory_batches"("id") ON DELETE RESTRICT,
    "store_id" UUID NOT NULL REFERENCES "stores"("id") ON DELETE RESTRICT,
    "reserved_quantity" INT NOT NULL DEFAULT 1 CHECK ("reserved_quantity" = 1),
    "unit_price_at_hold" DECIMAL(10, 2) NOT NULL,
    "status" "ReservationStatus" NOT NULL DEFAULT 'HELD',
    "qr_token_signature" TEXT NOT NULL,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "fulfilled_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW(),
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW()
);

CREATE INDEX "idx_reservations_user_id" ON "reservations"("user_id");
CREATE INDEX "idx_reservations_inventory_batch_id" ON "reservations"("inventory_batch_id");
CREATE INDEX "idx_reservations_store_id" ON "reservations"("store_id");

-- Critical Partial Index for Lease Expiration Worker
CREATE INDEX "idx_reservations_status_expires" ON "reservations"("status", "expires_at")
WHERE "status" = 'HELD';

-- 9. Compliance Audit Logs Table (Append-Only Ledger)
CREATE TABLE "reservation_compliance_audit_logs" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "reservation_id" UUID NOT NULL,
    "store_id" UUID NOT NULL,
    "inventory_batch_id" UUID NOT NULL,
    "product_name" VARCHAR(255) NOT NULL,
    "registration_id" VARCHAR(100) NOT NULL,
    "batch_lot" VARCHAR(100) NOT NULL,
    "expiry_date" DATE NOT NULL,
    "days_to_expiry_at_pickup" INT NOT NULL,
    "action" VARCHAR(50) NOT NULL,
    "pharmacist_id" UUID,
    "timestamp" TIMESTAMPTZ(6) NOT NULL DEFAULT NOW()
);

CREATE INDEX "idx_audit_reservation_id" ON "reservation_compliance_audit_logs"("reservation_id");
CREATE INDEX "idx_audit_store_id" ON "reservation_compliance_audit_logs"("store_id");
CREATE INDEX "idx_audit_timestamp" ON "reservation_compliance_audit_logs"("timestamp");

COMMIT;

-- ==========================================
-- DOWN MIGRATION (ROLLBACK INSTRUCTIONS)
-- ==========================================
-- DROP TRIGGER IF EXISTS trg_sync_store_location ON "stores";
-- DROP FUNCTION IF EXISTS sync_store_location_point();
-- DROP TABLE IF EXISTS "reservation_compliance_audit_logs" CASCADE;
-- DROP TABLE IF EXISTS "reservations" CASCADE;
-- DROP TABLE IF EXISTS "inventory_batches" CASCADE;
-- DROP TABLE IF EXISTS "products" CASCADE;
-- DROP TABLE IF EXISTS "categories" CASCADE;
-- DROP TABLE IF EXISTS "stores" CASCADE;
-- DROP TABLE IF EXISTS "users" CASCADE;
-- DROP TYPE IF EXISTS "ReservationStatus";
-- DROP TYPE IF EXISTS "InventoryStatus";
-- DROP TYPE IF EXISTS "CategoryCode";
-- DROP TYPE IF EXISTS "Role";
