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
    'successful_reservations': [`count<=${__ENV.INITIAL_STOCK || 1}`], // Exactly or at most initial stock
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000/api/v1';
const LISTING_ID = __ENV.LISTING_ID || '1d830f87-3532-4752-9599-4d6910a9058b';
const INITIAL_STOCK = __ENV.INITIAL_STOCK ? parseInt(__ENV.INITIAL_STOCK, 10) : 1;

export default function () {
  const payload = JSON.stringify({
    inventoryBatchId: LISTING_ID,
    quantity: 1,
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

export function teardown(data) {
  console.log(`[k6 Teardown] Concurrency test complete. Initial stock: ${INITIAL_STOCK}`);
}
