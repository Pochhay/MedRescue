# MedRescue Operational Workflows & Concurrency Protocols

**Phase:** Phase 1 (Research & Planning)  
**Status:** Locked Specification for Implementation & Testing  

---

## 1. Atomic Reservation State Machine

```mermaid
stateDiagram-v2
    [*] --> HELD: Customer Reserves (Atomic SQL Update)
    HELD --> FULFILLED: Counter Scan (Staff Verified)
    HELD --> EXPIRED_RELEASED: Lease Expiry (Worker Release, 120m TTL)
    HELD --> CANCELLED_BY_USER: User Manual Cancel (<120m)
    HELD --> VOIDED_BY_STORE: Pharmacist Clinical Override / Walk-in Void
    FULFILLED --> [*]
    EXPIRED_RELEASED --> [*]
    CANCELLED_BY_USER --> [*]
    VOIDED_BY_STORE --> [*]
```

### 1.1 State Definitions

| State | Inventory Impact | Description |
|---|---|---|
| `HELD` | `available_stock - 1`<br>`held_stock + 1` | 120-minute reservation lease active. Stock removed from public search catalog. |
| `FULFILLED` | `held_stock - 1`<br>`total_stock - 1` | Customer presented valid QR token at pharmacy counter; handover confirmed. |
| `EXPIRED_RELEASED` | `held_stock - 1`<br>`available_stock + 1` | Customer failed to claim within 120 minutes. Worker restored stock to public pool. User reliability score penalized. |
| `CANCELLED_BY_USER` | `held_stock - 1`<br>`available_stock + 1` | Self-service cancellation by user before 120m deadline. Stock restored. Zero penalty. |
| `VOIDED_BY_STORE` | `held_stock - 1`<br>`available_stock + 1` (or delisted if damaged) | Staff voids due to stock discrepancy or pharmacist safety decision. Zero customer penalty. |

---

## 2. Concurrency & Row Serialization Protocol

No Redis Redlock. No OCC version conflict loops. Row-level serialization executes directly in PostgreSQL.

### 2.1 Atomic Hold Execution
```sql
-- Transaction Step 1: Atomic Inventory Decrement
UPDATE inventory_batches
SET 
    available_stock = available_stock - :qty,
    held_stock = held_stock + :qty,
    updated_at = NOW()
WHERE id = :inventory_batch_id 
  AND available_stock >= :qty
RETURNING id, available_stock, held_stock;

-- Transaction Step 2 (if Step 1 returned row): Create Reservation Record
INSERT INTO reservations (
    id, user_id, inventory_batch_id, store_id, reserved_quantity,
    status, expires_at, created_at
) VALUES (
    :reservation_id, :user_id, :inventory_batch_id, :store_id, :qty,
    'HELD', NOW() + INTERVAL '120 minutes', NOW()
);
```
If Step 1 returns 0 rows $\implies$ HTTP 409 Conflict (`ERR_STOCK_EXHAUSTED`).

### 2.2 Background Lease Expiration Worker
Worker executes on scheduled interval (every 60 seconds):
```sql
WITH expired AS (
    SELECT id, inventory_batch_id, reserved_quantity, user_id
    FROM reservations
    WHERE status = 'HELD' 
      AND expires_at < NOW()
    FOR UPDATE SKIP LOCKED
    LIMIT 100
),
updated_reservations AS (
    UPDATE reservations r
    SET status = 'EXPIRED_RELEASED', updated_at = NOW()
    FROM expired e
    WHERE r.id = e.id
)
UPDATE inventory_batches b
SET 
    available_stock = b.available_stock + e.reserved_quantity,
    held_stock = b.held_stock - e.reserved_quantity,
    updated_at = NOW()
FROM expired e
WHERE b.id = e.inventory_batch_id;
```
Worker then executes user reliability score penalty.

---

## 3. Physical Walk-in vs. Digital Reservation Protocol ("Hold Basket")

### 3.1 The Physical Collision Problem
Retail pharmacy shelves have physical walk-in foot traffic. Between the moment a customer reserves online and visits the pharmacy, a walk-in customer could grab the item from the shelf.

### 3.2 Mitigation: Physical "Hold Basket" SOP
1. **Real-time Staff Notification:** When reservation transitions to `HELD`, pharmacy dashboard emits visual notification and audio alert.
2. **Physical Staging:** Pharmacy staff physically takes item off public retail shelf and places it into the counter "MedRescue Hold Basket" labeled with `reservation_id`.
3. **Walk-in Race Condition Resolution:** If a walk-in customer brings the item to counter before staff stages it:
   * Pharmacist scans barcode at POS $\implies$ POS webhook checks active reservations.
   * If stock is locked in `HELD`, POS prompts pharmacist:
     * **Option A:** Fulfill physical walk-in sale $\implies$ system triggers `VOIDED_BY_STORE` for digital user with polite push notification ("Item unavailable due to walk-in clash; customer reliability untouched").
     * **Option B:** Explain item is reserved; reserve alternative unit or offer substitute.

---

## 4. Counter Redemption & Offline Token Protocol

### 4.1 Cryptographic QR Token Payload
Dynamic QR code generated on customer device contains signed payload:
```json
{
  "rid": "c56a4180-65aa-42ec-a945-5fd21dec0538",
  "sid": "e2a149b8-89c6-43f1-b9b5-6a7501b4c9e1",
  "lid": "1d830f87-3532-4752-9599-4d6910a9058b",
  "qty": 1,
  "exp": 1789218000,
  "sig": "5a7f92b... (HMAC-SHA256 signature)"
}
```
* **Signature Key:** HMAC-SHA256 generated using `HMAC_SECRET` combined with `store_id` salt.
* **Tamper Prevention:** Any alteration of `rid`, `exp`, or `qty` invalidates signature verification.

### 4.2 Offline Scanner Verification & Resilient Sync

```mermaid
sequenceDiagram
    autonumber
    actor Staff as Pharmacy Staff
    participant PWA as PWA Counter Scanner
    participant IDB as Local IndexedDB
    participant API as Backend API
    participant DB as PostgreSQL

    Staff->>PWA: Scan Customer QR Code
    PWA->>PWA: Verify HMAC-SHA256 signature using cached Store Key
    PWA->>PWA: Verify exp timestamp > current local time
    alt Network Online
        PWA->>API: POST /api/v1/redemptions/verify { rid, token }
        API->>DB: Atomically UPDATE reservations SET status = 'FULFILLED'
        API-->>PWA: HTTP 200 OK + Audio Confirmation
    else Network Offline (Intermittent Disconnection)
        PWA->>PWA: Display "OFFLINE VERIFIED - OK TO HAND OVER"
        PWA->>IDB: Queue { action: 'FULFILL', rid, scanned_at }
        Note over PWA,IDB: Service Worker Background Sync triggers when online
        PWA->>API: Sync queued transactions
        API->>DB: Batch transition status to 'FULFILLED'
    end
```

---

## 5. Customer Reliability Scoring & Anti-Abuse Rules

### 5.1 Scoring Formula
Each customer account maintains an integer score: `reliability_score` (Starting baseline: $100$ points, range $[0, 100]$).

* **Successful Redemption (`FULFILLED`):** $+2$ points (capped at $100$).
* **Timely Cancellation (`CANCELLED_BY_USER`):** $0$ penalty.
* **Unclaimed Expiration (`EXPIRED_RELEASED`):** $-10$ points.
* **Store Void / Inventory Error (`VOIDED_BY_STORE`):** $0$ penalty.

### 5.2 Throttling Thresholds
* **Score $\ge 70$:** Standard tier. Up to 2 concurrent active holds permitted.
* **$40 \le \text{Score} < 70$:** Throttled tier. Max 1 active hold permitted.
* **Score $< 40$:** Suspended tier. Digital reservation privileges blocked. User must make in-person purchases only for 30 days.
