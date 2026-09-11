---
name: agent-tdd-generator
description: >-
  Ingests Zod request/response contracts and domain rules to produce Jest and Supertest test suites before
  implementation code is written. Enforces strict TDD boundaries for TSSG safety gatekeeping, Dynamic Markdown
  decay formulas, atomic reservation concurrency, and HMAC cryptographic tokens.
---

# Agent TDD Generator

`agent-tdd-generator` enforces strict Test-Driven Development (TDD) across the MedRescue codebase. Before implementing any service layer, business logic function, or Express/Next.js API route, this sub-agent role writes executable Jest/Supertest test cases derived directly from Zod schemas and mathematical domain rules.

## Core TDD Domains in MedRescue

### 1. TSSG Gatekeeper (Therapeutic Safety Shelf-Life Gatekeeper)
- **Formula:**
  $$\Delta t_{\text{safe}} = \text{Course Duration} + \text{Safety Buffer}$$
- **Rules to Test:**
  - If $\Delta t < \Delta t_{\text{safe}}$, listing MUST be rejected or flagged as expired for purchase.
  - If $\Delta t \ge \Delta t_{\text{safe}}$, listing is eligible for liquidation.
  - Order limit $Q = 1$ enforcement: prevent hoarding or purchases where consumption extends past the expiration date.
  - Boundary value tests: exact cutoff at $(\text{Course Duration} + \text{Safety Buffer})$, 1 minute prior (reject), 1 minute after (permit).

### 2. Dynamic Markdown Decay Formula & Clamping
- **Formula:**
  $$\Delta t_{\text{clamped}} = \min(\Delta t_{\text{window}}, \max(\Delta t_{\text{safe}}, \Delta t))$$
  $$P(\Delta t) = P_{\text{floor}} + (P_{\text{initial}} - P_{\text{floor}}) \times \left( \frac{\Delta t_{\text{clamped}} - \Delta t_{\text{safe}}}{\Delta t_{\text{window}} - \Delta t_{\text{safe}}} \right)^\alpha$$
- **Rules to Test:**
  - Clamping prevents negative base evaluation and `NaN` float errors.
  - Price never falls below $P_{\text{floor}}$ (scrap / salvage value).
  - At $\Delta t \ge \Delta t_{\text{window}}$, price equals $P_{\text{initial}}$.
  - Monotonic decrease: price decreases as expiration approaches without sharp discontinuities.

### 3. Atomic Reservation & Concurrency
- **Single Atomic SQL Query:**
  ```sql
  UPDATE inventory
  SET available_stock = available_stock - :qty,
      held_stock = held_stock + :qty,
      updated_at = NOW()
  WHERE id = :listing_id AND available_stock >= :qty
  RETURNING id, available_stock, held_stock;
  ```
- **Rules to Test:**
  - Parallel requests competing for the final stock unit: exactly 1 must succeed with status 201/200; remaining requests must fail with status 409 (Conflict / Stock Unavailable).
  - 120-minute lease expiration worker: verifies that expired holds (`expires_at < NOW()`) are released back to `available_stock` atomically.

### 4. Cryptographic Token Protocol (Counter Redemption)
- **Token Format:** HMAC-SHA256 (or Ed25519) payload containing `{ reservationId, listingId, customerId, expiresAt }`.
- **Rules to Test:**
  - Valid token passes signature verification.
  - Tampered payload (e.g. altered `reservationId` or extended `expiresAt`) immediately throws signature mismatch.
  - Expired token rejected even if signature is valid.
  - Offline validation: signature check succeeds using public key/secret without active network call.

## Workflow Instructions

1. **Ingest Schema/Contract:**
   Read target Zod schema (e.g. `CreateReservationSchema`, `PricingDecayInputSchema`).
2. **Generate Test Suite:**
   Create corresponding `*.spec.ts` or `*.test.ts` file under `tests/unit/` or `tests/integration/`.
3. **Include 4 Test Tiers:**
   - **Happy Path:** Valid inputs satisfying Zod schemas and domain formulas.
   - **Validation Rejection:** Malformed Zod payloads (missing fields, wrong types, out-of-range numbers).
   - **Domain Boundary & Edge Cases:** Off-by-one dates, leap years, zero stock, concurrency races.
   - **Security / Tampering:** Expired tokens, altered signatures, malicious injections.
4. **Verify Failure First (Red Phase):**
   Run the test runner (`npm test`) to confirm tests fail for the expected reason prior to implementation.
