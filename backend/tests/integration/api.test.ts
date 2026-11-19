import test, { describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { app } from '../../src/app.ts';
import { prisma, disconnectPrisma } from '../../src/db/prisma.ts';

describe('MedRescue End-to-End API Integration Test Suite', () => {
  let customerToken: string;
  let customerId: string;
  let staffToken: string;
  let targetBatchId: string;
  let activeReservationId: string;
  let qrPayload: any;
  let qrSignature: string;

  const testCustomerEmail = `integration.${Date.now()}@test.com`;

  const cleanupTestRecords = async () => {
    await prisma.complianceAuditLog.deleteMany({});
    // Release units held by the reservations about to be deleted so held_stock never becomes orphaned
    await prisma.$executeRaw`
      UPDATE inventory_batches ib
      SET available_stock = available_stock + sub.qty,
          held_stock = GREATEST(0, held_stock - sub.qty)
      FROM (
        SELECT inventory_batch_id, SUM(reserved_quantity)::int AS qty
        FROM reservations WHERE status = 'HELD' GROUP BY inventory_batch_id
      ) sub
      WHERE ib.id = sub.inventory_batch_id;
    `;
    await prisma.reservation.deleteMany({});
    await prisma.user.deleteMany({
      where: { email: { contains: 'integration.' } },
    });
  };

  before(async () => {
    await cleanupTestRecords();

    // Pick an active TSSG-compliant batch owned by staff.store1@medrescue.app
    const batch = await prisma.inventoryBatch.findFirst({
      where: {
        status: 'ACTIVE',
        availableStock: { gt: 5 },
        store: { owner: { email: 'staff.store1@medrescue.app' } },
        product: { category: { code: 'CAT_A' } },
        expiryDate: { gt: new Date(Date.now() + 45 * 24 * 60 * 60 * 1000) },
      },
      include: { product: true, store: true },
    });
    assert.ok(batch, 'Seeded batch must exist');
    targetBatchId = batch.id;
  });

  after(async () => {
    await cleanupTestRecords();
    await disconnectPrisma();
  });

  test('GET /health - Service Liveness Probe', async () => {
    const res = await request(app).get('/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.status, 'ok');
    assert.ok(res.body.timestamp);
  });

  test('POST /api/v1/auth/register - Register compliant customer', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({
        email: testCustomerEmail,
        password: 'ValidPassword123!',
      });

    assert.equal(res.status, 201);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.user.email, testCustomerEmail);
    assert.equal(res.body.data.user.role, 'CUSTOMER');
    assert.equal(res.body.data.user.reliabilityScore, 100);
    assert.ok(res.body.data.accessToken);

    customerToken = res.body.data.accessToken;
    customerId = res.body.data.user.id;
  });

  test('POST /api/v1/auth/login - Authenticate registered customer', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({
        email: testCustomerEmail,
        password: 'ValidPassword123!',
      });

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.ok(res.body.data.accessToken);
  });

  test('GET /api/v1/auth/me - Retrieve customer profile with JWT', async () => {
    const res = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${customerToken}`);

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.user.id, customerId);
  });

  test('GET /api/v1/deals - PostGIS Geospatial Radius Query', async () => {
    // Daun Penh landmark coordinates (11.5683, 104.9212)
    const res = await request(app)
      .get('/api/v1/deals')
      .query({
        lat: 11.5683,
        lng: 104.9212,
        radius: 5000,
        page: 1,
        limit: 10,
      });

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.ok(Array.isArray(res.body.data));
    assert.ok(res.body.data.length > 0, 'Should find nearby pharmacy deals');

    const firstDeal = res.body.data[0];
    assert.ok(firstDeal.batchId);
    assert.ok(firstDeal.store.name);
    assert.ok(firstDeal.distanceMeters <= 5000);
    assert.ok(firstDeal.discountRate >= 0.20 && firstDeal.discountRate <= 0.75);
    assert.ok(firstDeal.rankingScore > 0);
  });

  test('POST /api/v1/reservations - Atomic Single SQL Row Reservation (Q = 1)', async () => {
    const beforeBatch = await prisma.inventoryBatch.findUnique({
      where: { id: targetBatchId },
    });
    assert.ok(beforeBatch);

    const res = await request(app)
      .post('/api/v1/reservations')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        inventoryBatchId: targetBatchId,
        quantity: 1,
      });

    assert.equal(res.status, 201);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.reservation.inventoryBatchId, targetBatchId);
    assert.equal(res.body.data.reservation.reservedQuantity, 1);
    assert.equal(res.body.data.reservation.status, 'HELD');
    assert.equal(res.body.data.reservation.holdDurationMinutes, 120);

    // Cryptographic token payload
    assert.ok(res.body.data.qrToken.payload);
    assert.ok(res.body.data.qrToken.signature);
    assert.equal(res.body.data.qrToken.payload.qty, 1);

    activeReservationId = res.body.data.reservation.id;
    qrPayload = res.body.data.qrToken.payload;
    qrSignature = res.body.data.qrToken.signature;

    // Verify atomic inventory stock transition
    const afterBatch = await prisma.inventoryBatch.findUnique({
      where: { id: targetBatchId },
    });
    assert.ok(afterBatch);
    assert.equal(afterBatch.availableStock, beforeBatch.availableStock - 1);
    assert.equal(afterBatch.heldStock, beforeBatch.heldStock + 1);
  });

  test('POST /api/v1/reservations - Strict Q = 1 Anti-Hoarding rejection', async () => {
    const res = await request(app)
      .post('/api/v1/reservations')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        inventoryBatchId: targetBatchId,
        quantity: 2,
      });

    assert.equal(res.status, 400);
    assert.equal(res.body.success, false);
    assert.equal(res.body.error.code, 'VALIDATION_ERROR');
  });

  test('GET /api/v1/reservations/:id - Retrieve Active Reservation Details', async () => {
    const res = await request(app)
      .get(`/api/v1/reservations/${activeReservationId}`)
      .set('Authorization', `Bearer ${customerToken}`);

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.id, activeReservationId);
    assert.equal(res.body.data.status, 'HELD');
  });

  test('POST /api/v1/counter/fulfill - Staff Verification & Dispensing at Counter', async () => {
    // Login as seeded store staff
    const staffLoginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({
        email: 'staff.store1@medrescue.app',
        password: 'Password@123456',
      });

    assert.equal(staffLoginRes.status, 200);
    staffToken = staffLoginRes.body.data.accessToken;

    const res = await request(app)
      .post('/api/v1/counter/fulfill')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        reservationId: activeReservationId,
        qrPayload,
        signature: qrSignature,
      });

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.status, 'FULFILLED');
    assert.equal(res.body.data.quantity, 1);
    assert.ok(res.body.data.fulfilledAt);

    // Verify reservation status in DB
    const resDb = await prisma.reservation.findUnique({
      where: { id: activeReservationId },
    });
    assert.equal(resDb?.status, 'FULFILLED');
    assert.ok(resDb?.fulfilledAt);

    // Verify compliance audit ledger log was created
    const auditLog = await prisma.complianceAuditLog.findFirst({
      where: { reservationId: activeReservationId },
    });
    assert.ok(auditLog, 'Compliance audit ledger entry must exist');
    assert.equal(auditLog.action, 'DISPENSED_AT_COUNTER');
  });

  test('POST /api/v1/counter/fulfill - Reject Tampered QR Token Signature', async () => {
    const tamperedPayload = { ...qrPayload, qty: 5 };
    const res = await request(app)
      .post('/api/v1/counter/fulfill')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        reservationId: activeReservationId,
        qrPayload: tamperedPayload,
        signature: qrSignature,
      });

    assert.equal(res.status, 400);
    assert.equal(res.body.success, false);
  });

  test('LeaseExpirationWorker - Reclaim Expired Reservation with SKIP LOCKED', async () => {
    const { leaseWorker } = await import('../../src/workers/lease.worker.ts');

    // Pick a fresh active batch with stock
    const workerBatch = await prisma.inventoryBatch.findFirst({
      where: { status: 'ACTIVE', availableStock: { gt: 5 } },
    });
    assert.ok(workerBatch);

    // Create an expired reservation hold in the past
    const expiredRes = await prisma.reservation.create({
      data: {
        userId: customerId,
        inventoryBatchId: workerBatch.id,
        storeId: workerBatch.storeId,
        reservedQuantity: 1,
        unitPriceAtHold: 2.50,
        status: 'HELD',
        qrTokenSignature: 'dummy-signature-for-worker-test',
        expiresAt: new Date(Date.now() - 1000 * 60 * 5), // Expired 5 minutes ago
      },
    });

    // Artificially decrement available stock and increment held stock to simulate hold
    await prisma.$executeRaw`
      UPDATE inventory_batches
      SET available_stock = available_stock - 1,
          held_stock = held_stock + 1
      WHERE id = ${workerBatch.id}::uuid;
    `;

    const beforeStock = await prisma.inventoryBatch.findUnique({
      where: { id: workerBatch.id },
    });
    const beforeUser = await prisma.user.findUnique({
      where: { id: customerId },
    });

    // Run the worker
    const reclaimedCount = await leaseWorker.processExpiredLeases();
    assert.ok(reclaimedCount >= 1, 'Worker should have processed at least 1 expired lease');

    // Verify reservation status changed to EXPIRED_RELEASED
    const updatedRes = await prisma.reservation.findUnique({
      where: { id: expiredRes.id },
    });
    assert.equal(updatedRes?.status, 'EXPIRED_RELEASED');

    // Verify stock restoration
    const afterStock = await prisma.inventoryBatch.findUnique({
      where: { id: workerBatch.id },
    });
    assert.equal(afterStock!.availableStock, beforeStock!.availableStock + 1);
    assert.equal(afterStock!.heldStock, beforeStock!.heldStock - 1);

    // Verify 10-point uncollected hold reliability penalty
    const afterUser = await prisma.user.findUnique({
      where: { id: customerId },
    });
    assert.equal(afterUser!.reliabilityScore, beforeUser!.reliabilityScore - 10);

    // Clean up
    await prisma.reservation.delete({ where: { id: expiredRes.id } });
  });

  test('GET /api/v1/reservations/:id/stream - SSE connection and initial countdown state delivery', async () => {
    // Pick an active TSSG-compliant batch with available stock
    const streamBatch = await prisma.inventoryBatch.findFirst({
      where: {
        status: 'ACTIVE',
        availableStock: { gt: 5 },
        product: { category: { code: 'CAT_A' } },
        expiryDate: { gt: new Date(Date.now() + 45 * 24 * 60 * 60 * 1000) },
      },
    });
    assert.ok(streamBatch);

    // Create a new fresh reservation to stream
    const resvRes = await request(app)
      .post('/api/v1/reservations')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ inventoryBatchId: streamBatch.id, quantity: 1 });

    assert.equal(resvRes.status, 201);
    const streamResvId = resvRes.body.data.reservation.id;

    // Test SSE endpoint with query token parameter and once=true
    const res = await request(app)
      .get(`/api/v1/reservations/${streamResvId}/stream?token=${customerToken}&once=true`);

    assert.equal(res.status, 200);
    assert.equal(res.headers['content-type'], 'text/event-stream');
    assert.ok(res.text.includes('INITIAL_STATE'));
    assert.ok(res.text.includes(streamResvId));

    // Cleanup
    await prisma.reservation.delete({ where: { id: streamResvId } });
    await prisma.$executeRaw`
      UPDATE inventory_batches
      SET available_stock = available_stock + 1, held_stock = held_stock - 1
      WHERE id = ${streamBatch.id}::uuid;
    `;
  });

  test('POST /api/v1/inventory/ingest - Pharmacist ingests batch with TSSG approval', async () => {
    // Find a valid active product (e.g. Paracetamol)
    const product = await prisma.product.findFirst({
      where: { barcode: '884123456701' },
    });
    assert.ok(product);

    // 45 days in future (compliant for Category A oral OTC > 30d)
    const expiryDate = new Date(Date.now() + 45 * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);

    const res = await request(app)
      .post('/api/v1/inventory/ingest')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        productId: product.id,
        batchLot: 'LOT-TEST-INGEST-01',
        expiryDate,
        stockCount: 25,
        unitCost: 1.50,
      });

    assert.equal(res.status, 201);
    assert.equal(res.body.success, true);
    assert.ok(res.body.data.batchId);
    assert.equal(res.body.data.status, 'ACTIVE');
    assert.ok(res.body.data.discountRate >= 0.20);
    assert.ok(res.body.data.currentDiscountPrice < res.body.data.initialPrice);

    // Clean up created batch
    await prisma.inventoryBatch.delete({ where: { id: res.body.data.batchId } });
  });

  test('POST /api/v1/inventory/ingest - Reject batch violating TSSG safety shelf-life', async () => {
    const product = await prisma.product.findFirst({
      where: { barcode: '884123456701' }, // Category A requires 30d + 5d course = 35d
    });
    assert.ok(product);

    // Only 15 days in future (violates 35d minimum safe shelf life)
    const unsafeExpiry = new Date(Date.now() + 15 * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);

    const res = await request(app)
      .post('/api/v1/inventory/ingest')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        productId: product.id,
        batchLot: 'LOT-TEST-UNSAFE',
        expiryDate: unsafeExpiry,
        stockCount: 10,
        unitCost: 1.00,
      });

    assert.equal(res.status, 422);
    assert.equal(res.body.success, false);
    assert.equal(res.body.error.code, 'TSSG_VIOLATION');
  });

  test('GET /api/v1/inventory/batches - Retrieve store batches for staff portal', async () => {
    const res = await request(app)
      .get('/api/v1/inventory/batches')
      .set('Authorization', `Bearer ${staffToken}`);

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.ok(Array.isArray(res.body.data));
    assert.ok(res.body.data.length > 0);
    assert.ok(res.body.data[0].productName);
    assert.ok(res.body.data[0].availableStock >= 0);
  });

  test('SECURITY: Regulator endpoints strictly reject non-ADMIN roles (403 FORBIDDEN)', async () => {
    const custOverview = await request(app)
      .get('/api/v1/regulator/overview')
      .set('Authorization', `Bearer ${customerToken}`);
    assert.equal(custOverview.status, 403);

    const staffOverview = await request(app)
      .get('/api/v1/regulator/overview')
      .set('Authorization', `Bearer ${staffToken}`);
    assert.equal(staffOverview.status, 403);

    const custCreateStore = await request(app)
      .post('/api/v1/regulator/stores')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ name: 'Rogue Store', licenseNumber: 'FAKE-999', address: '123 Fake St' });
    assert.equal(custCreateStore.status, 403);
  });

  test('SECURITY: Newly registered customer receives [] from GET /reservations (no cross-user leak)', async () => {
    const freshEmail = `integration.fresh.${Date.now()}@test.com`;
    const reg = await request(app)
      .post('/api/v1/auth/register')
      .send({ email: freshEmail, password: 'ValidPassword123!' });
    assert.equal(reg.status, 201);

    const res = await request(app)
      .get('/api/v1/reservations')
      .set('Authorization', `Bearer ${reg.body.data.accessToken}`);
    assert.equal(res.status, 200);
    assert.deepEqual(res.body.data, []);
  });

  test('SECURITY: Refresh token cannot be used as Bearer access token (401 INVALID_TOKEN)', async () => {
    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: testCustomerEmail, password: 'ValidPassword123!' });
    assert.equal(loginRes.status, 200);

    const setCookieHeader = loginRes.headers['set-cookie'];
    const cookieStr = Array.isArray(setCookieHeader) ? setCookieHeader[0] : String(setCookieHeader || '');
    const match = cookieStr.match(/refreshToken=([^;]+)/);
    assert.ok(match && match[1], 'Refresh cookie must be present');

    const meRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${match[1]}`);
    assert.equal(meRes.status, 401);
  });

  test('SECURITY: Cross-store staff cannot fulfill or delete another pharmacy batch/hold (403 FORBIDDEN)', async () => {
    const staff2Login = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'staff.store2@medrescue.app', password: 'Password@123456' });
    assert.equal(staff2Login.status, 200);
    const staff2Token = staff2Login.body.data.accessToken;

    // Staff 2 attempts to delete Store 1's targetBatchId
    const delRes = await request(app)
      .delete(`/api/v1/inventory/batches/${targetBatchId}`)
      .set('Authorization', `Bearer ${staff2Token}`);
    assert.equal(delRes.status, 403);

    // Create a fresh reservation at Store 1 and attempt fulfillment as Staff 2
    const holdRes = await request(app)
      .post('/api/v1/reservations')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ inventoryBatchId: targetBatchId, quantity: 1 });
    assert.equal(holdRes.status, 201);

    const crossFulfill = await request(app)
      .post('/api/v1/counter/fulfill')
      .set('Authorization', `Bearer ${staff2Token}`)
      .send({
        reservationId: holdRes.body.data.reservation.id,
        qrPayload: holdRes.body.data.qrToken.payload,
        signature: holdRes.body.data.qrToken.signature,
      });
    assert.equal(crossFulfill.status, 403);

    // Clean up by cancelling as customer
    const cancelRes = await request(app)
      .post(`/api/v1/reservations/${holdRes.body.data.reservation.id}/cancel`)
      .set('Authorization', `Bearer ${customerToken}`);
    assert.equal(cancelRes.status, 200);
  });

  test('SECURITY: Reject unknown productId (no TSSG fallback bypass) and unsafe javascript: imageUrl', async () => {
    const safeExpiry = new Date(Date.now() + 50 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

    const badImgRes = await request(app)
      .post('/api/v1/inventory/ingest')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        productId: '00000000-0000-4000-8000-000000000099',
        batchLot: 'LOT-XSS-TEST',
        expiryDate: safeExpiry,
        stockCount: 5,
        unitCost: 1.0,
        imageUrl: 'javascript:alert(1)',
      });
    assert.equal(badImgRes.status, 400);

    const badProductRes = await request(app)
      .post('/api/v1/inventory/ingest')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        productId: '00000000-0000-4000-8000-000000000099',
        batchLot: 'LOT-UNKNOWN-PROD',
        expiryDate: safeExpiry,
        stockCount: 5,
        unitCost: 1.0,
      });
    assert.equal(badProductRes.status, 404);
  });
});
