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
    'http_req_duration': ['p(95)<800'], // 95% latency SLA < 800ms under Docker-to-host bridge
    'server_errors': ['count==0'],       // Zero 500 errors allowed
    'zero_oversell_rate': ['rate==1.0'], // 100% of responses must be clean 201 or 409
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://host.docker.internal:4000/api/v1';

export function setup() {
  console.log(`[k6 Setup] Authenticating against ${BASE_URL}/auth/login...`);

  const loginRes = http.post(
    `${BASE_URL}/auth/login`,
    JSON.stringify({
      email: 'sopheap.customer@gmail.com',
      password: 'Password@123456',
    }),
    { headers: { 'Content-Type': 'application/json' } }
  );

  check(loginRes, {
    'auth succeeded': (r) => r.status === 200,
  });

  const token = loginRes.json('data.accessToken');

  let batchId = __ENV.LISTING_ID;
  let initialStock = __ENV.INITIAL_STOCK ? parseInt(__ENV.INITIAL_STOCK, 10) : 0;

  if (!batchId) {
    const dealsRes = http.get(
      `${BASE_URL}/deals?lat=11.5683&lng=104.9212&radius=5000&limit=1`
    );
    const deals = dealsRes.json('data');
    if (deals && deals.length > 0) {
      batchId = deals[0].batchId;
      initialStock = deals[0].availableStock;
      console.log(`[k6 Setup] Target batch selected: ${batchId} (Available stock: ${initialStock})`);
    } else {
      throw new Error('No active deals found to test!');
    }
  }

  return { token, batchId, initialStock };
}

export default function (data) {
  const payload = JSON.stringify({
    inventoryBatchId: data.batchId,
    quantity: 1,
  });

  const params = {
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${data.token}`,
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
  console.log(`[k6 Teardown] Spike contention test complete for batch ${data.batchId}. Initial stock was: ${data.initialStock}`);
}
