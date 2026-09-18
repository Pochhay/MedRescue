# MedRescue UI/UX Wireframes & Component Architecture Specification

**Phase:** Phase 2 (Design & Prototyping)  
**Status:** Locked Specification for Implementation & Testing  
**Tech Stack:** Next.js 15 (App Router), React 19, Tailwind CSS, Radix UI / Shadcn primitives, Leaflet / OSM, `@zxing/library`  

---

## 1. Information Architecture & Navigation

```
[MedRescue Platform]
 ├── / (Customer Portal)
 │    ├── Deal Discovery Map & Feed
 │    ├── Active Reservation Modal (Dynamic QR + 120m Timer)
 │    └── Customer Profile & Reliability Score
 ├── /merchant (Pharmacy Staff Portal)
 │    ├── Inventory Ingestion & TSSG Gatekeeper Form
 │    ├── Active Stock & Expiry Table
 │    └── Waste Divergence Analytics (kg Diverted, Revenue Recovered)
 └── /counter (PWA Counter Scanner)
      ├── Camera Scanner Viewport (ZXing + File Fallback)
      ├── Offline Verification Cache (IndexedDB + Service Worker)
      └── Redemption Confirmation Overlay
```

---

## 2. Customer Deal Discovery & Interactive Map (`/`)

### 2.1 Layout Wireframe (Desktop & Mobile Responsive)
```
+-------------------------------------------------------------------------+
| [MedRescue Logo]   [📍 Phnom Penh (Change)]  [Radius: 5km ▼]   [Auth/Profile] |
+-------------------------------------------------------------------------+
| Filters: [All] [💊 Oral OTC (Cat A)] [👁️ Drops (Cat B)] [🧴 Topical (Cat C)] |
+------------------------------------+------------------------------------+
|  DEALS LIST (Scrollable Cards)     |  INTERACTIVE MAP (Leaflet / OSM)   |
|                                    |                                    |
| +--------------------------------+ |   +----------------------------+   |
| | Paracetamol 500mg (10 tabs)    | |   |                            |   |
| | Central Pharmacy • 850m away   | |   |         [📍 $2.25]         |   |
| | Expiry: 25 Oct 2026 (43d left) | |   |                            |   |
| | ~~$5.00~~ -> **$2.25** (-55%)  | |   |    [You 🔵]                |   |
| | [Reserve Unit (Hold 120m)]     | |   |               [📍 $1.50]   |   |
| +--------------------------------+ |   |                            |   |
|                                    |   +----------------------------+   |
| +--------------------------------+ |                                    |
| | Hydrocortisone Cream 1% (15g)  | | Controls:                          |
| | Preah Monivong Pharmacy • 1.4km| | [Recenter User]  [Search Area]     |
| | Expiry: 12 Nov 2026 (61d left) | |                                    |
| | ~~$6.50~~ -> **$3.90** (-40%)  | |                                    |
| | [Reserve Unit (Hold 120m)]     | |                                    |
| +--------------------------------+ |                                    |
+------------------------------------+------------------------------------+
```

### 2.2 Component State & Props
* **`<DiscoveryMap />`:**
  * Props: `stores: StoreLocation[]`, `userCoords: { lat, lng }`, `radiusMeters: number`.
  * Behavior: Renders custom price marker pins (`$2.25`). Clicking pin scrolls list to matching item card.
* **`<DealCard />`:**
  * Props: `item: ListingDealItem`, `onReserve: (batchId: string) => void`.
  * Visuals: Expiry urgency badge (`<30d`: amber pill; `<14d`: red alert pill).

---

## 3. Atomic Reservation Modal & Dynamic QR Screen

### 3.1 Modal Wireframe (`<dialog>` Native Overlay with Backdrop Blur)
```
+--------------------------------------------------------------+
|                         RESERVATION HOLD                     |
|                                                              |
|  Product:   Paracetamol 500mg Tablets (Box of 10)            |
|  Store:     Central Community Pharmacy                       |
|  Address:   123 Monivong Blvd, Phnom Penh                    |
|  Hold Price: $2.25 (Pay in-store upon pickup)                |
|                                                              |
|  +--------------------------------------------------------+  |
|  |             RESERVATION LEASE TIME REMAINING           |  |
|  |                       01:58:42                         |  |
|  |       [==============================---------]        |  |
|  +--------------------------------------------------------+  |
|                                                              |
|                   +----------------------+                   |
|                   |                      |                   |
|                   |   [  QR CODE  ]      |                   |
|                   |   (HMAC Dynamic)     |                   |
|                   |                      |                   |
|                   +----------------------+                   |
|             Token Ref: c56a-4180-65aa-42ec                   |
|                                                              |
|  ⚠️ Rule: Must pick up within 120 minutes.                   |
|  Uncollected holds reduce customer reliability by 10 points. |
|                                                              |
|  [ Cancel Hold & Restore Stock ]             [ Close Dialog ]|
+--------------------------------------------------------------+
```

### 3.2 Key Functional Hooks
* **`useCountdown(expiresAt)`:** Computes remaining milliseconds, ticks every second, dispatches `onExpire()` when elapsed to automatically refresh inventory state.
* **`useCancelReservation()`:** Calls `POST /api/v1/reservations/:id/cancel` and restores item to public catalog with zero customer score penalty.

---

## 4. Pharmacist POS Counter Verification Scanner (`/counter`)

### 4.1 Progressive Web Application (PWA) Layout
```
+--------------------------------------------------------------+
| [MedRescue Counter]   Store: #004 Central  [🟢 Online / 🟠 Sync]|
+--------------------------------------------------------------+
|                                                              |
|               +------------------------------+               |
|               |  CAMERA VIEWPORT (@zxing)    |               |
|               |                              |               |
|               |         [ + Reticle + ]      |               |
|               |                              |               |
|               +------------------------------+               |
|                                                              |
|  [ 📷 Switch Camera ]            [ 📁 Upload File Fallback ] |
|                                                              |
|  +--------------------------------------------------------+  |
|  |  VERIFICATION RESULT: READY TO SCAN                    |  |
|  |  Point camera at customer's dynamic MedRescue QR code  |  |
|  +--------------------------------------------------------+  |
+--------------------------------------------------------------+
```

### 4.2 Redemption Verification Feedback Cards

#### A. Success Confirmation (Green Card + Audio Chime)
```
+--------------------------------------------------------------+
| ✅ VERIFIED — RELEASE ITEM TO CUSTOMER                       |
|                                                              |
| Product:     Paracetamol 500mg Tablets                       |
| Batch Lot:   LOT-2026-A1                                     |
| Quantity:    1 Unit                                          |
| Hold Price:  $2.25 (Collect Cash / POS Payment)              |
| Expiry Date: 25 Oct 2026 (43 days remaining)                |
| Scanned At:  16:45:10                                        |
|                                                              |
| [ ✔️ Complete Handover & Close ]                              |
+--------------------------------------------------------------+
```

#### B. Error / Expired Alert (Red Card + Warning Buzzer)
```
+--------------------------------------------------------------+
| ❌ REDEMPTION REJECTED: LEASE EXPIRED (HTTP 410)             |
|                                                              |
| Reason: Reservation expired 14 minutes ago.                  |
| Stock has been restored to public marketplace.               |
| DO NOT release item under clearance reservation.             |
|                                                              |
| [ Dismiss & Scan Next ]                                      |
+--------------------------------------------------------------+
```

### 4.3 Offline Resilience Fallback Architecture
* **Key Storage:** Store HMAC secret or public verification key cached in `localStorage` on initial login.
* **Offline Detection:** `navigator.onLine` listener updates UI status pill.
* **IndexedDB Queue:** If offline, scanned token verified locally against expiration timestamp and stored in `IndexedDB.unfulfilled_redemptions`.
* **Sync Trigger:** Service Worker registers `sync` event (`sync-redemptions`) that auto-flushes to backend once connectivity is restored.

---

## 5. Pharmacy Merchant Inventory & Waste Dashboard (`/merchant`)

### 5.1 Batch Ingestion & TSSG Gatekeeper Form
```
+--------------------------------------------------------------+
| INGEST NEAR-EXPIRY INVENTORY BATCH                           |
+--------------------------------------------------------------+
| Select Product: [ Paracetamol 500mg Tablets (NDC 50090-001) ]|
| Batch / Lot #:  [ LOT-2026-X1          ]                     |
| Expiration Date:[ 2026-10-30           ] (42 days left)      |
| Physical Units: [ 12                   ]                     |
| Unit Cost:      [ $1.20                ] Base Retail: $5.00  |
+--------------------------------------------------------------+
| TSSG SAFETY PREVIEW & PRICING ENGINE:                        |
|                                                              |
|   Category Safety Window (Cat A): 30 Days                    |
|   Remaining Days (42d) > Safety Cutoff (30d)                 |
|   Safety Status: ✅ APPROVED FOR LIQUIDATION                 |
|                                                              |
|   Dynamic Clearance Markdown:   55% OFF                      |
|   Calculated Listing Price:     $2.25                        |
|   Estimated Margin:             +$1.05 / unit                |
+--------------------------------------------------------------+
| [ Publish Batch to MedRescue Marketplace ]                   |
+--------------------------------------------------------------+
```

### 5.2 Store Analytics & Waste Divergence Metrics Cards
* **Metric 1:** Total Chemical Waste Diverted: `48.5 kg` (calculated from product unit weight $\times$ fulfilled quantity).
* **Metric 2:** Near-Expiry Revenue Recovered: `$1,420.50`.
* **Metric 3:** Store Redemptions Reliability Ratio: `96.2%` (influences geospatial ranking score $w_3$).
* **Metric 4:** Active Holds Pending Counter Pickup: `3 items`.
