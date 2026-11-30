import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { Role } from '@prisma/client';
import { app } from '../../src/app.ts';
import { AuthService } from '../../src/services/auth.service.ts';

describe('Security Controls & Access Control Test Suite (DB-Independent)', () => {
  const customerTokens = AuthService.generateTokens(
    '11111111-1111-4111-8111-111111111111',
    'customer@example.com',
    Role.CUSTOMER
  );
  const staffTokens = AuthService.generateTokens(
    '22222222-2222-4222-8222-222222222222',
    'staff@example.com',
    Role.STORE_STAFF
  );
  const adminTokens = AuthService.generateTokens(
    '33333333-3333-4333-8333-333333333333',
    'admin@example.com',
    Role.ADMIN
  );

  it('rejects refresh tokens used as Bearer access tokens (401 INVALID_TOKEN)', async () => {
    const res = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${adminTokens.refreshToken}`);
    assert.equal(res.status, 401);
    assert.equal(res.body.error.code, 'INVALID_TOKEN');
  });

  it('blocks CUSTOMER and STORE_STAFF from all /api/v1/regulator admin routes (403 FORBIDDEN)', async () => {
    for (const token of [customerTokens.accessToken, staffTokens.accessToken]) {
      const overview = await request(app)
        .get('/api/v1/regulator/overview')
        .set('Authorization', `Bearer ${token}`);
      assert.equal(overview.status, 403);

      const createStore = await request(app)
        .post('/api/v1/regulator/stores')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: 'Unauthorized Store', licenseNumber: 'FAKE-01', address: '123 St' });
      assert.equal(createStore.status, 403);

      const createCat = await request(app)
        .post('/api/v1/regulator/categories')
        .set('Authorization', `Bearer ${token}`)
        .send({ code: 'CAT_X', name: 'Unsafe', defaultSafetyDays: 1 });
      assert.equal(createCat.status, 403);

      const createProduct = await request(app)
        .post('/api/v1/regulator/products')
        .set('Authorization', `Bearer ${token}`)
        .send({
          name: 'Unauthorized Med',
          activeIngredient: 'Test',
          dosageForm: 'Oral Tablet',
          categoryCode: 'CAT_A',
          standardCourseDays: 7,
          baseRetailPrice: 5.0,
          barcode: '8850006999999',
          registrationId: 'MOH-KH-TEST',
        });
      assert.equal(createProduct.status, 403);

      const sweep = await request(app)
        .post('/api/v1/regulator/sweep-leases')
        .set('Authorization', `Bearer ${token}`);
      assert.equal(sweep.status, 403);
    }
  });

  it('blocks ADMIN and CUSTOMER from STORE_STAFF inventory & counter routes (403 FORBIDDEN)', async () => {
    for (const token of [adminTokens.accessToken, customerTokens.accessToken]) {
      const batches = await request(app)
        .get('/api/v1/inventory/batches')
        .set('Authorization', `Bearer ${token}`);
      assert.equal(batches.status, 403);

      const products = await request(app)
        .get('/api/v1/inventory/products')
        .set('Authorization', `Bearer ${token}`);
      assert.equal(products.status, 403);

      const delBatch = await request(app)
        .delete('/api/v1/inventory/batches/44444444-4444-4444-8444-444444444444')
        .set('Authorization', `Bearer ${token}`);
      assert.equal(delBatch.status, 403);

      const voidHold = await request(app)
        .post('/api/v1/reservations/44444444-4444-4444-8444-444444444444/void')
        .set('Authorization', `Bearer ${token}`);
      assert.equal(voidHold.status, 403);
    }
  });

  it('rejects malformed UUID path parameters with 400 VALIDATION_ERROR', async () => {
    const res1 = await request(app)
      .delete('/api/v1/inventory/batches/not-a-uuid')
      .set('Authorization', `Bearer ${staffTokens.accessToken}`);
    assert.equal(res1.status, 400);

    const res2 = await request(app)
      .patch('/api/v1/regulator/stores/not-a-uuid/verify')
      .set('Authorization', `Bearer ${adminTokens.accessToken}`)
      .send({ isVerified: true });
    assert.equal(res2.status, 400);

    const res3 = await request(app)
      .post('/api/v1/reservations/not-a-uuid/cancel')
      .set('Authorization', `Bearer ${customerTokens.accessToken}`);
    assert.equal(res3.status, 400);
  });

  it('rejects XSS javascript: URLs in batch imageUrl and regulator store licensePdfUrl', async () => {
    const imgRes = await request(app)
      .post('/api/v1/inventory/ingest')
      .set('Authorization', `Bearer ${staffTokens.accessToken}`)
      .send({
        productId: '44444444-4444-4444-8444-444444444444',
        batchLot: 'LOT-XSS-01',
        expiryDate: '2027-01-15',
        stockCount: 5,
        unitCost: 1.5,
        imageUrl: 'javascript:alert(1)',
      });
    assert.equal(imgRes.status, 400);

    const licRes = await request(app)
      .post('/api/v1/regulator/stores')
      .set('Authorization', `Bearer ${adminTokens.accessToken}`)
      .send({
        name: 'Test Pharmacy',
        licenseNumber: 'LIC-999',
        address: '123 Phnom Penh',
        licensePdfUrl: 'javascript:alert(1)',
      });
    assert.equal(licRes.status, 400);
  });

  it('rejects untrusted cross-origin CORS requests', async () => {
    const res = await request(app)
      .get('/health')
      .set('Origin', 'https://evil-attacker.example');
    assert.equal(res.headers['access-control-allow-origin'], undefined);
  });
});
