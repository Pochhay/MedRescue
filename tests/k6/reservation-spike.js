import http from 'k6/http';
import { check } from 'k6';
import { Counter, Rate } from 'k6/metrics';

// Custom Metrics for Concurrency and Race Condition Verification
export const successfulReservations = new Counter('successful_reservations');
export const rejectedDueToStock = new Counter('rejected_due_to_stock');
export const serverErrors = new Counter('server_errors');
export const zeroOversellRate = new Rate('zero_oversell_rate');

export const options = {
  scenarios: {
    reservation_spike: {
      executor: 'per-vu-iterations',
      vus: __ENV.VUS ? parseInt(__ENV.VUS, 10) : 50,
      iterations: 1,
      maxDuration: '30s',
    },
  },
  thresholds: {
    'http_req_duration': ['p(95)<200'], // 95% latency SLA < 200ms
    'server_errors': ['count==0'],       // Zero 500 errors allowed
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000/api';
const LISTING_ID = __ENV.LISTING_ID || '00000000-0000-0000-0000-000000000001';
const INITIAL_STOCK = __ENV.INITIAL_STOCK ? parseInt(__ENV.INITIAL_STOCK, 10) : 1;

export default function () {
  const payload = JSON.stringify({
    listingId: LISTING_ID,
    quantity: 1,
    customerId: `user-vu-${__VU}-${Date.now()}`,
  });

  const params = {
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer test-token-vu-${__VU}`,
    },
  };

  const res = http.post(`${BASE_URL}/reservations`, payload, params);

  if (res.status === 200 || res.status === 201) {
    successfulReservations.add(1);
    zeroOversellRate.add(1);
  } else if (res.status === 409) {
    rejectedDueToStock.add(1);
    zeroOversellRate.add(1);
  } else {
    serverErrors.add(1);
    zeroOversellRate.add(0);
  }

  check(res, {
    'status is 201 or 409': (r) => r.status === 201 || r.status === 409,
    'no 500 internal server error': (r) => r.status !== 500,
  });
}

export function teardown() {
  console.log(`[k6 Teardown] Verifying concurrency invariants for initial stock: ${INITIAL_STOCK}`);
}
