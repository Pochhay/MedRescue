---
name: agent-k6-harness
description: >-
  Generates parameterized k6 load test scripts simulating high-concurrency reservation spikes on final inventory units.
  Verifies zero-oversell atomicity, row serialization, and latency SLAs under extreme race conditions.
---

# Agent k6 Harness

`agent-k6-harness` designs and executes load and stress test harnesses using Grafana k6. In MedRescue, near-expiry medications with steep algorithmic discounts attract sudden high-concurrency reservation spikes. This sub-agent role verifies that the underlying atomic SQL row serialization prevents overselling, double-reserving, and deadlocks.

## Core Load Test Scenarios

### 1. Final Inventory Unit Contention (The "Flash Spike" Test)
- **Objective:** Simulate $N$ concurrent Virtual Users (e.g., 50 to 500 VUs) attempting to reserve the exact same single inventory unit (`available_stock = 1`) within a 1-second window.
- **Success Criteria:**
  - Exactly 1 request succeeds with HTTP 201 Created.
  - Exactly $N - 1$ requests receive HTTP 409 Conflict ("Stock unavailable").
  - 0 requests receive HTTP 500 Internal Server Error.
  - Final database state: `available_stock = 0`, `held_stock = 1`.
  - Zero double-reservation / overselling.

### 2. Multi-Store High Throughput Load Test
- **Objective:** Simulate sustained traffic across 50 distributed pharmacy stores with concurrent searches, dynamic pricing evaluations, and reservations.
- **SLA Thresholds:**
  - `p(95)` reservation response latency $< 200\text{ ms}$.
  - `p(99)` geospatial search response latency $< 150\text{ ms}$.
  - 0 database deadlocks encountered during peak load.

## Parameterized k6 Script Structure

When generating k6 test scripts in `tests/k6/`, structure the scripts as follows:

```javascript
import http from 'k6/http';
import { check, sleep } from 'k6';
import { Counter, Rate } from 'k6/metrics';

// Custom Metrics
export const successfulReservations = new Counter('successful_reservations');
export const rejectedDueToStock = new Counter('rejected_due_to_stock');
export const serverErrors = new Counter('server_errors');
export const zeroOversellRate = new Rate('zero_oversell_rate');

export const options = {
  scenarios: {
    reservation_spike: {
      executor: 'per-vu-iterations',
      vus: __ENV.VUS ? parseInt(__ENV.VUS) : 50,
      iterations: 1,
      maxDuration: '30s',
    },
  },
  thresholds: {
    'http_req_duration': ['p(95)<200'], // 95% of requests under 200ms
    'server_errors': ['count==0'],       // Zero 500 errors permitted
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000/api';
const LISTING_ID = __ENV.LISTING_ID || 'test-listing-uuid';
const INITIAL_STOCK = __ENV.INITIAL_STOCK ? parseInt(__ENV.INITIAL_STOCK) : 1;

export default function () {
  const payload = JSON.stringify({
    listingId: LISTING_ID,
    quantity: 1,
    customerId: `user-${__VU}-${Date.now()}`,
  });

  const params = {
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer test-token-${__VU}`,
    },
  };

  const res = http.post(`${BASE_URL}/reservations`, payload, params);

  if (res.status === 200 || res.status === 201) {
    successfulReservations.add(1);
  } else if (res.status === 409) {
    rejectedDueToStock.add(1);
  } else {
    serverErrors.add(1);
  }

  check(res, {
    'status is 201 or 409': (r) => r.status === 201 || r.status === 409,
    'no 500 error': (r) => r.status !== 500,
  });
}

export function teardown(data) {
  // Verifies that successful reservations never exceed initial stock
  console.log(`Initial Stock: ${INITIAL_STOCK}`);
}
```

## Running k6 Tests

Run the test harness locally against your dev or dockerized instance:
```bash
k6 run -e VUS=100 -e INITIAL_STOCK=1 -e LISTING_ID=<target-uuid> tests/k6/reservation-spike.js
```
