# MedRescue REST API & OpenAPI 3.0 Specification

**Phase:** Phase 2 (Design & Prototyping)  
**Status:** Locked Specification for Implementation & Testing  
**Base URL:** `/api/v1`  

---

## 1. Authentication & Identity (`/auth`)

### 1.1 `POST /auth/register`
* **Access:** Public
* **Request Body:**
  ```json
  {
    "email": "customer@example.com",
    "password": "SecurePassword123!",
    "role": "CUSTOMER"
  }
  ```
* **Success Response (201 Created):**
  ```json
  {
    "user": {
      "id": "c56a4180-65aa-42ec-a945-5fd21dec0538",
      "email": "customer@example.com",
      "role": "CUSTOMER",
      "reliabilityScore": 100
    },
    "accessToken": "eyJhbGciOiJSUzI1NiIs..."
  }
  ```
* **Cookie Set:** `refreshToken=<token>; HttpOnly; Secure; SameSite=Strict; Path=/api/v1/auth`

### 1.2 `POST /auth/login`
* **Access:** Public
* **Request Body:** `{ "email": "...", "password": "..." }`
* **Success Response (200 OK):** `{ "user": { ... }, "accessToken": "..." }`

---

## 2. Spatial Deal Discovery (`/listings`)

### 2.1 `GET /listings/search`
* **Access:** Public / Authenticated
* **Query Parameters:**

| Parameter | Type | Required | Default | Validation / Constraints |
|---|---|---|---|---|
| `lat` | Float | **Yes** | — | $-90.0 \le \text{lat} \le 90.0$ |
| `lng` | Float | **Yes** | — | $-180.0 \le \text{lng} \le 180.0$ |
| `radius` | Integer | No | `5000` | In meters. $1000 \le \text{radius} \le 25000$ |
| `category` | String | No | — | `CAT_A`, `CAT_B`, `CAT_C`, `CAT_D` |
| `minDiscount`| Float | No | `0.20` | $0.20 \le \text{minDiscount} \le 0.75$ |
| `page` | Integer | No | `1` | $\ge 1$ |
| `limit` | Integer | No | `20` | $1 \le \text{limit} \le 50$ |

* **Success Response (200 OK):**
  ```json
  {
    "data": [
      {
        "batchId": "1d830f87-3532-4752-9599-4d6910a9058b",
        "productName": "Paracetamol 500mg Tablets",
        "activeIngredient": "Acetaminophen",
        "categoryCode": "CAT_A",
        "dosageForm": "Tablet",
        "store": {
          "id": "e2a149b8-89c6-43f1-b9b5-6a7501b4c9e1",
          "name": "Central Community Pharmacy",
          "address": "123 Monivong Blvd, Phnom Penh",
          "latitude": 11.5564,
          "longitude": 104.9282,
          "fulfillmentReliability": 0.95
        },
        "baseRetailPrice": 5.00,
        "currentDiscountPrice": 2.25,
        "discountRate": 0.55,
        "expiryDate": "2026-10-25",
        "daysToExpiry": 43,
        "availableStock": 4,
        "distanceMeters": 850,
        "rankingScore": 0.81
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 1
    }
  }
  ```

---

## 3. Atomic Reservations (`/reservations`)

### 3.1 `POST /reservations`
* **Access:** Customer (Role: `CUSTOMER`, `reliabilityScore` $\ge 40$)
* **Request Body:**
  ```json
  {
    "inventoryBatchId": "1d830f87-3532-4752-9599-4d6910a9058b",
    "quantity": 1
  }
  ```
  *(Alias `listingId` accepted for backwards compatibility with test harnesses).*
* **Concurrency Guarantee:** Atomic PostgreSQL conditional decrement.
* **Success Response (201 Created):**
  ```json
  {
    "reservation": {
      "id": "c56a4180-65aa-42ec-a945-5fd21dec0538",
      "inventoryBatchId": "1d830f87-3532-4752-9599-4d6910a9058b",
      "productName": "Paracetamol 500mg Tablets",
      "storeName": "Central Community Pharmacy",
      "reservedQuantity": 1,
      "unitPriceAtHold": 2.25,
      "status": "HELD",
      "expiresAt": "2026-09-18T18:15:00.000Z",
      "holdDurationMinutes": 120
    },
    "qrToken": {
      "payload": {
        "rid": "c56a4180-65aa-42ec-a945-5fd21dec0538",
        "sid": "e2a149b8-89c6-43f1-b9b5-6a7501b4c9e1",
        "bid": "1d830f87-3532-4752-9599-4d6910a9058b",
        "qty": 1,
        "exp": 1790100900
      },
      "signature": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
    }
  }
  ```
* **Error Responses:**
  * `409 Conflict` (`ERR_STOCK_EXHAUSTED`): Another customer reserved the last unit.
  * `403 Forbidden` (`ERR_USER_THROTTLED`): Active holds limit reached or reliability score $< 40$.
  * `400 Bad Request` (`ERR_TSSG_VIOLATION`): Shelf life fell below $\Delta t_{\text{safe}}$.

### 3.2 `POST /reservations/:id/cancel`
* **Access:** Owner Customer
* **Success Response (200 OK):**
  ```json
  {
    "message": "Reservation cancelled successfully; inventory restored.",
    "reservationId": "c56a4180-65aa-42ec-a945-5fd21dec0538",
    "status": "CANCELLED_BY_USER"
  }
  ```

---

## 4. Counter Redemption & Verification (`/redemptions`)

### 4.1 `POST /redemptions/verify`
* **Access:** Store Staff / Admin (Role: `STORE_STAFF`, `ADMIN`)
* **Request Body:**
  ```json
  {
    "reservationId": "c56a4180-65aa-42ec-a945-5fd21dec0538",
    "qrPayload": {
      "rid": "c56a4180-65aa-42ec-a945-5fd21dec0538",
      "sid": "e2a149b8-89c6-43f1-b9b5-6a7501b4c9e1",
      "bid": "1d830f87-3532-4752-9599-4d6910a9058b",
      "qty": 1,
      "exp": 1790100900
    },
    "signature": "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
  }
  ```
* **Verification Engine:**
  1. Validates HMAC-SHA256 signature against store secret.
  2. Confirms `exp > NOW()`.
  3. Validates current database reservation status is `HELD`.
  4. Atomically transitions status to `FULFILLED`, creates immutable audit log row, awards $+2$ reliability score to user.
* **Success Response (200 OK):**
  ```json
  {
    "status": "FULFILLED",
    "productName": "Paracetamol 500mg Tablets",
    "batchLot": "LOT-2026-A1",
    "quantity": 1,
    "fulfilledAt": "2026-09-18T16:45:10.000Z",
    "message": "Redemption confirmed. Release package to customer."
  }
  ```
* **Error Responses:**
  * `410 Gone` (`ERR_LEASE_EXPIRED`): Reservation expired; stock already released.
  * `401 Unauthorized` (`ERR_INVALID_SIGNATURE`): Tampered QR payload.
  * `403 Forbidden` (`ERR_WRONG_STORE`): QR presented at incorrect pharmacy location.

---

## 5. Inventory & Store Management (`/inventory`)

### 5.1 `POST /inventory/batches`
* **Access:** Store Staff (Role: `STORE_STAFF`)
* **Request Body:**
  ```json
  {
    "productId": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
    "batchLot": "LOT-2026-A1",
    "expiryDate": "2026-11-30",
    "stockCount": 15,
    "unitCost": 1.50
  }
  ```
* **TSSG Gatekeeper Evaluation:**
  Calculates remaining days $\Delta t = \text{expiryDate} - \text{NOW()}$.
  If $\Delta t \le \text{defaultSafetyDays} \implies$ Reject with `400 Bad Request` (`ERR_TSSG_VIOLATION`).
  Otherwise computes initial dynamic discount price $P_{\text{listing}}$ using clamped decay curve.
* **Success Response (201 Created):**
  ```json
  {
    "batchId": "1d830f87-3532-4752-9599-4d6910a9058b",
    "initialPrice": 5.00,
    "currentDiscountPrice": 3.50,
    "discountRate": 0.30,
    "status": "ACTIVE"
  }
  ```
