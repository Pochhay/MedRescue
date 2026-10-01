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

  before(async () => {
    // Pick an active batch with available stock from the seeded database
    const batch = await prisma.inventoryBatch.findFirst({
      where: {
        status: 'ACTIVE',
        availableStock: { gt: 5 },
      },
      include: { product: true, store: true },
    });
    assert.ok(batch, 'Seeded batch must exist');
    targetBatchId = batch.id;
  });

  after(async () => {
    // Cleanup created test records
    if (activeReservationId) {
      await prisma.complianceAuditLog.deleteMany({
        where: { reservationId: activeReservationId },
      });
      await prisma.reservation.deleteMany({
        where: { id: activeReservationId },
      });
    }
    await prisma.user.deleteMany({
      where: { email: { in: ['integration.customer@test.com'] } },
    });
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
        email: 'integration.customer@test.com',
        password: 'ValidPassword123!',
      });

    assert.equal(res.status, 201);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.user.email, 'integration.customer@test.com');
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
        email: 'integration.customer@test.com',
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

    // Create an expired reservation hold in the past
    const expiredRes = await prisma.reservation.create({
      data: {
        userId: customerId,
        inventoryBatchId: targetBatchId,
        storeId: (await prisma.inventoryBatch.findUnique({ where: { id: targetBatchId } }))!.storeId,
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
      WHERE id = ${targetBatchId}::uuid;
    `;

    const beforeStock = await prisma.inventoryBatch.findUnique({
      where: { id: targetBatchId },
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
      where: { id: targetBatchId },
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
});
