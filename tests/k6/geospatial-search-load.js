import http from 'k6/http';
import { check } from 'k6';
import { Rate } from 'k6/metrics';

export const errorRate = new Rate('errors');

export const options = {
  stages: [
    { duration: '3s', target: 20 },  // Ramp-up
    { duration: '10s', target: 50 }, // Sustained load
    { duration: '2s', target: 0 },   // Ramp-down
  ],
  thresholds: {
    'http_req_duration': ['p(95)<300'], // 95% of spatial searches served under 300ms
    'errors': ['rate<0.01'],            // Error rate must be under 1%
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://host.docker.internal:4000/api/v1';

// Phnom Penh GPS coordinates matrix
const TEST_COORDINATES = [
  { lat: 11.5683, lng: 104.9212, name: 'Daun Penh' },
  { lat: 11.5504, lng: 104.9255, name: 'BKK1' },
  { lat: 11.5711, lng: 104.8972, name: 'Toul Kork' },
  { lat: 11.5432, lng: 104.9341, name: 'Chamkar Mon' },
  { lat: 11.5855, lng: 104.8722, name: 'Sen Sok' },
];

const CATEGORIES = ['ALL', 'CAT_A', 'CAT_B', 'CAT_C', 'CAT_D'];

export default function () {
  const coord = TEST_COORDINATES[Math.floor(Math.random() * TEST_COORDINATES.length)];
  const category = CATEGORIES[Math.floor(Math.random() * CATEGORIES.length)];
  const radius = 3000 + Math.floor(Math.random() * 5000); // 3km to 8km

  let url = `${BASE_URL}/deals?lat=${coord.lat}&lng=${coord.lng}&radius=${radius}`;
  if (category !== 'ALL') {
    url += `&category=${category}`;
  }

  const res = http.get(url);

  const success = check(res, {
    'status is 200': (r) => r.status === 200,
    'has deals array': (r) => {
      try {
        const body = r.json();
        return Array.isArray(body.data);
      } catch {
        return false;
      }
    },
  });

  errorRate.add(!success);
}
