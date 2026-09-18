# MedRescue Project Memory & Architectural Guidelines

## Core Architectural Decisions

### 1. Concurrency & Reservations
* **No Redlock / OCC mix:** Avoid triple redundancy.
* **Row serialization:** Use single atomic SQL query:
  ```sql
  UPDATE inventory
  SET available_stock = available_stock - :qty,
      held_stock = held_stock + :qty,
      updated_at = NOW()
  WHERE id = :listing_id AND available_stock >= :qty
  RETURNING id, available_stock, held_stock;
  ```
* **Lease expiration:** 120-minute hold TTL. Periodic worker queries `expires_at < NOW()` with `FOR UPDATE SKIP LOCKED`.

### 2. Infrastructure & Queues
* **No Upstash free tier for BullMQ:** Polling commands exhaust 10,000 commands/day quota in <45 minutes.
* **Execution:** Run Redis 7 container locally and on staging VPS via `docker-compose.yml`, or use PostgreSQL-backed queue (`pg-boss`).

### 3. Formulas & Algorithmic Guardrails
* **Dynamic Markdown Decay:** Clamp time delta before evaluating exponent to prevent negative base NaN errors:
  $$\Delta t_{\text{clamped}} = \min(\Delta t_{\text{window}}, \max(\Delta t_{\text{safe}}, \Delta t))$$
* **TSSG Gatekeeper:** Minimum safety threshold $\Delta t_{\text{safe}} = \text{Course Duration} + \text{Safety Buffer}$. Evaluate against total order quantity or enforce order limit $Q = 1$.
* **Geospatial Ranking:**
  * Score range: strictly normalize store reliability score $\text{Rel}(s_i) \in [0.0, 1.0]$.
  * Filter condition: enforce `ST_DWithin` bounding box prior to calculating proximity score $(1 - d/R)$.

### 4. Database & ORM
* **PostGIS Integration:** Spatial geometry `Point, 4326` with GiST indexes.
* **Migration Safeguard:** Prisma cannot generate or manage GiST indexes natively. Maintain spatial columns and GiST index definitions in raw SQL migration scripts (`prisma/migrations/`).
* **Coordinate Ordering:** Strict `ST_MakePoint(longitude, latitude)` format.

### 5. Counter Redemption & Offline Resilience
* **Token Protocol:** Cryptographically signed tokens (HMAC-SHA256 / Ed25519) containing reservation metadata and expiration timestamp.
* **Offline Handling:** PWA caches store verification key. Counter staff validates tokens offline; local state queued in IndexedDB and synced via Service Worker Background Sync API.

### 6. TDD Enforcement
* Strict pre-implementation tests required for:
  1. `TSSG Gatekeeper` boundary and cutoff rules.
  2. `Dynamic Markdown` pricing formula and clamping.
  3. `Atomic Reservation` concurrency tests (k6 + Jest integration).
  4. Cryptographic token signing and validation.

---

## Tooling, MCP Servers & Agent Workflows

### 1. Model Context Protocol (MCP) Servers
* **`@modelcontextprotocol/server-postgres`**: Direct database introspection. Allows agent to execute schema queries, inspect PostGIS geometry layouts, and run `EXPLAIN ANALYZE` on spatial queries directly.
* **`@modelcontextprotocol/server-github`**: Automates sprint task management, issue tracking, PR reviews, and milestone alignment across 6 sprints.
* **`playwright-mcp` (`@executeautomation/playwright-mcp-server`)**: Automates browser testing for PWA camera stream, QR scanning flow, and end-to-end customer reservation verification.

### 2. IDE Extensions (VS Code / Cursor)
* **Spatial & DB**: Database Client (`cweijan.vscode-database-client2`) — supports native PostGIS geometry viewer directly in IDE map tabs.
* **API & Concurrency**: REST Client (`humao.rest-client`) / Bruno (`usebruno.bruno`) — version-controlled `.http` test scripts committed directly in repository alongside code (`tests/api/reservations.http`).
* **Containerization**: Docker (`ms-azuretools.vscode-docker`) — container lifecycle management, logs, and volume monitoring for local Redis and PostgreSQL instances.

### 3. Agent Workflows & Sub-Agent Roles (Skills)
* **`agent-migration-guard`** (`.agents/skills/agent-migration-guard`): Validates every database migration file. Flags dropped GiST indexes, missing spatial constraints (`Point, 4326`), inverted coordinates, and unindexed foreign keys before execution.
* **`agent-tdd-generator`** (`.agents/skills/agent-tdd-generator`): Ingests Zod request/response contracts and produces Jest/Supertest test suites before implementation code is written.
* **`agent-k6-harness`** (`.agents/skills/agent-k6-harness`): Generates parameterized k6 load test scripts simulating high-concurrency reservation spikes on final inventory units (`tests/k6/reservation-spike.js`).

---

## Finalized Implementation Standards (Grill-Me Alignment)
* **Background Worker:** Pure PostgreSQL Native Worker with `SKIP LOCKED` (no Redis/Upstash polling dependency for queue operations).
* **Inventory & Walk-in Conflicts:** Standalone clearance catalog with physical counter "Hold Basket" protocol.
* **Real-Time Client Updates:** Server-Sent Events (SSE) for hold countdown and counter alert events, with TanStack Query HTTP polling fallback.
* **Map & Geolocation Provider:** Leaflet + OpenStreetMap raster tiles + Nominatim geocoding ($0 cost, 100% open-source).
* **Synthetic Seeding Strategy:** Two-tier seeder (lightweight 10-store dev seed + `--scale=50k` k6 benchmark stress flag).
* **Authentication Tokens:** Dual-token JWT with symmetric HS256 (15-min access token + 7-day secure HTTP-only refresh cookie).

