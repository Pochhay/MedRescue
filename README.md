# MedRescue

Algorithmic multi-store near-expiry pharmaceutical clearance marketplace built for Phnom Penh, Cambodia. MedRescue connects Ministry of Health (MoH) licensed pharmacies with patients through safety-gated dynamic pricing, geospatial discovery, atomic inventory holds, and offline-resilient counter QR redemption.

---

## Core Features

- **Time-Safe Safety Gatekeeper (TSSG):** Filters out and blocks clearance listings whose remaining shelf life falls below `standard_course_days + safety_buffer_days`.
- **Clamped Dynamic Markdown Pricing:** Applies exponential discount decay clamped within $[\Delta t_{\text{safe}}, \Delta t_{\text{window}}]$ to maximize waste recovery while preventing unsafe floor pricing or `NaN` boundary errors.
- **PostGIS Geospatial Discovery:** Radius filtering via `ST_DWithin` backed by a GiST spatial index (`Point, 4326`), composite ranking by proximity and store reliability score, and an interactive Leaflet / OpenStreetMap explorer.
- **Atomic Hold Reservations & Self-Healing TTL Worker:** Single-statement PostgreSQL row serialization (`available_stock >= qty`) prevents overselling under concurrency spikes, paired with a PostgreSQL `FOR UPDATE SKIP LOCKED` worker expiring unclaimed 120-minute holds.
- **Offline-Resilient Counter QR Redemption (PWA):** Cryptographically signed `HMAC-SHA256` pickup tokens, live camera QR scanning via `@zxing/browser`, and IndexedDB + Service Worker background sync for low-connectivity pharmacy counters.
- **Four Role Portals:**
  - **Customer Marketplace (`/`)**: Geospatial search, batch safety inspection, and 120-minute hold booking.
  - **Pharmacy Store Portal (`/merchant`)**: Near-expiry batch listing, markdown preview, and active counter holds management.
  - **Counter QR Scanner (`/counter`)**: Instant camera/manual pickup verification with offline queue support.
  - **MoH Regulator Console (`/regulator`)**: Pharmacy license oversight, batch compliance verification, and audit ledger review.

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, Leaflet + OpenStreetMap, `@zxing/browser`, `qrcode`, Service Worker PWA |
| **Backend** | Node.js 22+, Express 4, TypeScript, Prisma 6, Zod, Argon2, HS256 JWT + HTTP-only refresh cookies, Helmet |
| **Database & Infra** | PostgreSQL 16 + PostGIS 3.4, Redis 7, Docker Compose |
| **Testing & Load** | Node.js built-in test runner (`node --test`), Supertest, k6 load testing, Bruno & REST Client collections |

---

## Prerequisites

- **Node.js** 22+ and **npm**
- **Docker** / **Docker Compose** (for PostGIS and Redis)

---

## Quick Start

### 1. Start Database & Cache Services

```bash
docker compose up -d
```

This starts `medrescue-postgres` (PostGIS 16-3.4 on port `5432`) and `medrescue-redis` (Redis 7 on port `6379`).

### 2. Configure Environment Variables

Copy `.env.example` to `.env` (and configure `backend/.env` / `frontend/.env.local` if customizing ports or URLs):

```bash
cp .env.example .env
```

Default local service ports:
- **Backend API:** `http://localhost:3000` (configured via `PORT` in `.env`)
- **Frontend App:** `http://localhost:3001` (proxies `/api/v1/*` to `BACKEND_INTERNAL_URL`, defaulting to `http://localhost:3000`)
- **PostgreSQL / PostGIS:** `localhost:5432`
- **Redis:** `localhost:6379`

### 3. Install Dependencies

```bash
npm --prefix backend install
npm --prefix frontend install
```

### 4. Generate Prisma Client, Run Migrations & Seed Data

```bash
npm --prefix backend run prisma:generate
npm --prefix backend run prisma:migrate
npm --prefix backend run seed
```

For high-volume geospatial benchmarking (`50k` synthetic records), pass the scale flag:

```bash
npm --prefix backend run seed -- --scale=50k
```

### 5. Run Development Servers

Start both backend and frontend together from the root directory:

```bash
npm run dev:all
```

Or run them separately:

```bash
npm run dev:backend
npm run dev:frontend
```

Open `http://localhost:3001` in your browser.

---

## Demo Accounts

Seeded accounts share the password `Password@123456`:

| Role | Email | Portal |
| --- | --- | --- |
| **Customer** | `sopheap.customer@gmail.com` | `/` |
| **Pharmacy Staff** | `staff.store1@medrescue.app` | `/merchant`, `/counter` |
| **MoH Regulator / Admin** | `admin@medrescue.app` | `/regulator` |

---

## Testing & Benchmarks

### Unit, Integration & Type Checks

```bash
# Run backend test suite
npm test

# Type-check backend
npm --prefix backend run typecheck

# Type-check frontend
cd frontend && npx tsc --noEmit
```

### Load & Concurrency Testing (k6)

Run the k6 scripts under `tests/k6/` against a running local backend:

- `tests/k6/reservation-spike.js` — verifies zero-oversell atomicity under concurrent reservation spikes on limited stock.
- `tests/k6/geospatial-search-load.js` — measures PostGIS GiST radius query latency under concurrent load.

API request collections are also available in `tests/api/reservations.http` (REST Client) and `tests/bruno/` (Bruno).

---

## Project Structure

```text
MedRescue/
├── backend/              # Express API, Prisma schema & PostGIS migrations, domain services, tests
├── frontend/             # Next.js 16 App Router PWA (marketplace, merchant, counter, regulator)
├── tests/
│   ├── api/              # VS Code REST Client (.http) requests
│   ├── bruno/            # Bruno API collection
│   └── k6/               # k6 concurrency & geospatial load test scripts
├── docker-compose.yml    # PostGIS 16 + Redis 7 services
├── package.json          # Workspace convenience scripts
├── tsconfig.json         # Root TypeScript configuration for backend/tests
└── .env.example          # Environment variable template
```
