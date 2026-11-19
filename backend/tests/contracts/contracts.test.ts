import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  RegisterUserSchema,
  LoginUserSchema,
  SearchListingsQuerySchema,
  CreateReservationSchema,
  VerifyRedemptionSchema,
  CreateInventoryBatchSchema,
} from '../../src/shared/contracts/index.ts';

describe('Zod Contracts Test Suite', () => {
  describe('Auth Contracts', () => {
    it('should validate compliant user registration (assigns customer on server)', () => {
      const valid = {
        email: 'customer@centralmed.com',
        password: 'Password123!',
      };
      const result = RegisterUserSchema.safeParse(valid);
      assert.equal(result.success, true);
      if (result.success) {
        assert.equal((result.data as Record<string, unknown>).role, undefined);
      }
    });

    it('should reject weak password lacking uppercase letter', () => {
      const invalid = {
        email: 'user@example.com',
        password: 'password123!',
      };
      const result = RegisterUserSchema.safeParse(invalid);
      assert.equal(result.success, false);
      if (!result.success) {
        assert.match(result.error.issues[0].message, /uppercase/i);
      }
    });

    it('should reject invalid email format', () => {
      const invalid = {
        email: 'not-an-email',
        password: 'Password123!',
      };
      const result = LoginUserSchema.safeParse(invalid);
      assert.equal(result.success, false);
    });
  });

  describe('Spatial Deal Search Contract', () => {
    it('should parse valid spatial query parameters and apply defaults', () => {
      const query = {
        lat: '11.5564',
        lng: '104.9282',
        radius: '3000',
      };
      const result = SearchListingsQuerySchema.safeParse(query);
      assert.equal(result.success, true);
      if (result.success) {
        assert.equal(result.data.lat, 11.5564);
        assert.equal(result.data.lng, 104.9282);
        assert.equal(result.data.radius, 3000);
        assert.equal(result.data.minDiscount, 0.20);
        assert.equal(result.data.page, 1);
        assert.equal(result.data.limit, 20);
      }
    });

    it('should reject latitude exceeding geographic range', () => {
      const query = {
        lat: '95.0',
        lng: '104.9282',
      };
      const result = SearchListingsQuerySchema.safeParse(query);
      assert.equal(result.success, false);
    });

    it('should reject search radius below 1,000m minimum bounding box', () => {
      const query = {
        lat: '11.5564',
        lng: '104.9282',
        radius: '500',
      };
      const result = SearchListingsQuerySchema.safeParse(query);
      assert.equal(result.success, false);
    });
  });

  describe('Reservation Contract & Concurrency Guardrails', () => {
    it('should accept quantity Q = 1 with inventoryBatchId', () => {
      const payload = {
        inventoryBatchId: '1d830f87-3532-4752-9599-4d6910a9058b',
        quantity: 1,
      };
      const result = CreateReservationSchema.safeParse(payload);
      assert.equal(result.success, true);
      if (result.success) {
        assert.equal(result.data.inventoryBatchId, '1d830f87-3532-4752-9599-4d6910a9058b');
        assert.equal(result.data.quantity, 1);
      }
    });

    it('should map legacy listingId alias to inventoryBatchId', () => {
      const payload = {
        listingId: '1d830f87-3532-4752-9599-4d6910a9058b',
        quantity: 1,
      };
      const result = CreateReservationSchema.safeParse(payload);
      assert.equal(result.success, true);
      if (result.success) {
        assert.equal(result.data.inventoryBatchId, '1d830f87-3532-4752-9599-4d6910a9058b');
      }
    });

    it('should strictly reject order quantity Q > 1 (TSSG Anti-Hoarding guardrail)', () => {
      const payload = {
        inventoryBatchId: '1d830f87-3532-4752-9599-4d6910a9058b',
        quantity: 2,
      };
      const result = CreateReservationSchema.safeParse(payload);
      assert.equal(result.success, false);
      if (!result.success) {
        assert.match(result.error.issues[0].message, /strict limit Q = 1/i);
      }
    });

    it('should reject reservation request missing both batch IDs', () => {
      const payload = {
        quantity: 1,
      };
      const result = CreateReservationSchema.safeParse(payload);
      assert.equal(result.success, false);
    });
  });

  describe('Counter Redemption Verification Contract', () => {
    it('should validate correctly signed counter redemption payload', () => {
      const payload = {
        reservationId: 'c56a4180-65aa-42ec-a945-5fd21dec0538',
        qrPayload: {
          rid: 'c56a4180-65aa-42ec-a945-5fd21dec0538',
          sid: 'e2a149b8-89c6-43f1-b9b5-6a7501b4c9e1',
          bid: '1d830f87-3532-4752-9599-4d6910a9058b',
          qty: 1,
          exp: 1790100900,
        },
        signature: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
      };
      const result = VerifyRedemptionSchema.safeParse(payload);
      assert.equal(result.success, true);
    });

    it('should reject redemption with tampered quantity in QR payload', () => {
      const payload = {
        reservationId: 'c56a4180-65aa-42ec-a945-5fd21dec0538',
        qrPayload: {
          rid: 'c56a4180-65aa-42ec-a945-5fd21dec0538',
          sid: 'e2a149b8-89c6-43f1-b9b5-6a7501b4c9e1',
          bid: '1d830f87-3532-4752-9599-4d6910a9058b',
          qty: 3, // Tampered
          exp: 1790100900,
        },
        signature: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
      };
      const result = VerifyRedemptionSchema.safeParse(payload);
      assert.equal(result.success, false);
    });
  });

  describe('Inventory Batch Ingestion Contract', () => {
    it('should validate valid batch ingestion input', () => {
      const payload = {
        productId: '3fa85f64-5717-4562-b3fc-2c963f66afa6',
        batchLot: 'LOT-2026-X1',
        expiryDate: '2026-11-15',
        stockCount: 20,
        unitCost: 2.50,
      };
      const result = CreateInventoryBatchSchema.safeParse(payload);
      assert.equal(result.success, true);
    });

    it('should reject invalid date format', () => {
      const payload = {
        productId: '3fa85f64-5717-4562-b3fc-2c963f66afa6',
        batchLot: 'LOT-2026-X1',
        expiryDate: '15/11/2026', // Bad format
        stockCount: 20,
        unitCost: 2.50,
      };
      const result = CreateInventoryBatchSchema.safeParse(payload);
      assert.equal(result.success, false);
    });

    it('should reject javascript: XSS URI in imageUrl and accept safe data URI', () => {
      const xssPayload = {
        productId: '3fa85f64-5717-4562-b3fc-2c963f66afa6',
        batchLot: 'LOT-2026-X1',
        expiryDate: '2026-11-15',
        stockCount: 20,
        unitCost: 2.50,
        imageUrl: 'javascript:alert(document.cookie)',
      };
      assert.equal(CreateInventoryBatchSchema.safeParse(xssPayload).success, false);

      const safePayload = {
        ...xssPayload,
        imageUrl: '/images/medicines/paracetamol.svg',
      };
      assert.equal(CreateInventoryBatchSchema.safeParse(safePayload).success, true);
    });
  });
});
