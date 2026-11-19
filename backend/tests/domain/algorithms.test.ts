import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateClampedDecay,
  calculateListingPrice,
  evaluateTSSG,
  calculateGeospatialScore,
  daysUntilExpiry,
} from '../../src/domain/index.ts';

describe('Domain Algorithms & Mathematical Guardrails Test Suite', () => {
  describe('Dynamic Markdown Decay Function', () => {
    it('should clamp days beyond 90d horizon to exact base discount dMin (20%)', () => {
      const discount = calculateClampedDecay(120, 30, 90, 0.20, 0.75, 1.8);
      assert.equal(discount, 0.20);
    });

    it('should return exact dMin (20%) at 90d horizon boundary', () => {
      const discount = calculateClampedDecay(90, 30, 90, 0.20, 0.75, 1.8);
      assert.equal(discount, 0.20);
    });

    it('should produce accelerated non-linear markdown mid-decay window (60d)', () => {
      const discount = calculateClampedDecay(60, 30, 90, 0.20, 0.75, 1.8);
      assert.equal(discount, 0.358);
    });

    it('should evaluate to exact ceiling discount dMax (75%) at deltaTSafe boundary (30d)', () => {
      const discount = calculateClampedDecay(30, 30, 90, 0.20, 0.75, 1.8);
      assert.equal(discount, 0.75);
    });

    it('should clamp safety violation (<30d) without NaN base error', () => {
      const discount = calculateClampedDecay(25, 30, 90, 0.20, 0.75, 1.8);
      assert.equal(discount, 0.75);
      assert.equal(Number.isNaN(discount), false);
    });

    it('should avoid division-by-zero NaN when deltaTSafe >= deltaTWindow', () => {
      const discountEqual = calculateClampedDecay(95, 90, 90, 0.20, 0.75, 1.8);
      const discountGreater = calculateClampedDecay(120, 120, 90, 0.20, 0.75, 1.8);
      assert.equal(discountEqual, 0.75);
      assert.equal(discountGreater, 0.75);
      assert.equal(Number.isNaN(discountEqual), false);
      assert.equal(Number.isNaN(discountGreater), false);
    });

    it('should correctly calculate dynamic listing price from base price', () => {
      const listingPrice = calculateListingPrice(5.00, 0.55);
      assert.equal(listingPrice, 2.25);
    });
  });

  describe('TSSG Gatekeeper Enforcement', () => {
    it('should permit Cat A Oral OTC when remaining days > category safety buffer', () => {
      const result = evaluateTSSG({
        remainingDays: 31,
        categorySafetyDays: 30,
        courseDays: 0,
        quantity: 1,
      });
      assert.equal(result.eligible, true);
    });

    it('should reject Cat A Oral OTC at exact 30 days cutoff boundary', () => {
      const result = evaluateTSSG({
        remainingDays: 30,
        categorySafetyDays: 30,
        courseDays: 0,
        quantity: 1,
      });
      assert.equal(result.eligible, false);
      assert.equal(result.code, 'ERR_TSSG_VIOLATION');
    });

    it('should evaluate safety threshold using (courseDays * Q + categorySafetyDays)', () => {
      // 7-day course + 30-day safety buffer = 37 days threshold
      const rejected = evaluateTSSG({
        remainingDays: 35,
        categorySafetyDays: 30,
        courseDays: 7,
        quantity: 1,
      });
      assert.equal(rejected.eligible, false);
      assert.equal(rejected.thresholdDays, 37);

      const approved = evaluateTSSG({
        remainingDays: 38,
        categorySafetyDays: 30,
        courseDays: 7,
        quantity: 1,
      });
      assert.equal(approved.eligible, true);
      assert.equal(approved.thresholdDays, 37);
    });

    it('should reject Cat B Eye drops with 59 days shelf-life (requires 60d)', () => {
      const result = evaluateTSSG({
        remainingDays: 59,
        categorySafetyDays: 60,
        courseDays: 0,
        quantity: 1,
      });
      assert.equal(result.eligible, false);
      assert.equal(result.code, 'ERR_TSSG_VIOLATION');
    });

    it('should block purchase with quantity Q > 1 regardless of shelf-life', () => {
      const result = evaluateTSSG({
        remainingDays: 60,
        categorySafetyDays: 30,
        courseDays: 0,
        quantity: 2,
      });
      assert.equal(result.eligible, false);
      assert.equal(result.code, 'ERR_QUANTITY_LIMIT_EXCEEDED');
    });
  });

  describe('Multi-Objective Geospatial Proximity Scoring', () => {
    it('should calculate balanced score for deal within radius', () => {
      const score = calculateGeospatialScore(1000, 5000, 0.50, 0.90);
      assert.equal(score, 0.715);
    });

    it('should return 0 for items beyond radius (bounding box guard)', () => {
      const score = calculateGeospatialScore(5500, 5000, 0.75, 1.0);
      assert.equal(score, 0);
    });
  });

  describe('Date-only Timezone Arithmetic', () => {
    it('should calculate calendar day difference regardless of time-of-day', () => {
      const expiry = '2026-10-25';
      const now = '2026-09-18';
      const days = daysUntilExpiry(expiry, now);
      assert.equal(days, 37);
    });

    it('should evaluate to 0 if expiry is today', () => {
      const today = '2026-09-30';
      const days = daysUntilExpiry(today, today);
      assert.equal(days, 0);
    });
  });
});
