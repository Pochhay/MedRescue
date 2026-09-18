import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

// Pure algorithm implementations adhering strictly to docs/specs/algorithms.md

export function calculateClampedDecay(
  deltaT: number,
  deltaTSafe: number,
  deltaTWindow: number = 90,
  dMin: number = 0.20,
  dMax: number = 0.75,
  gamma: number = 1.8
): number {
  const deltaTClamped = Math.min(deltaTWindow, Math.max(deltaTSafe, deltaT));
  const ratio = (deltaTClamped - deltaTSafe) / (deltaTWindow - deltaTSafe);
  const discount = dMin + (dMax - dMin) * Math.pow(1 - ratio, gamma);
  return Math.round(discount * 1000) / 1000;
}

export function evaluateTSSG(
  remainingDays: number,
  categoryCutoffDays: number,
  quantity: number = 1
): { eligible: boolean; code?: string } {
  if (quantity !== 1) {
    return { eligible: false, code: 'ERR_QUANTITY_LIMIT_EXCEEDED' };
  }
  if (remainingDays <= categoryCutoffDays) {
    return { eligible: false, code: 'ERR_TSSG_VIOLATION' };
  }
  return { eligible: true };
}

export function calculateGeospatialScore(
  distanceMeters: number,
  radiusMeters: number,
  discountRate: number,
  storeReliability: number,
  w1: number = 0.45,
  w2: number = 0.35,
  w3: number = 0.20
): number {
  if (distanceMeters > radiusMeters) {
    return 0; // Guardrail: outside bounding radius
  }
  const proximityFactor = Math.max(0, 1.0 - distanceMeters / radiusMeters);
  const normalizedRel = Math.min(1.0, Math.max(0.0, storeReliability));
  const score = w1 * proximityFactor + w2 * discountRate + w3 * normalizedRel;
  return Math.round(score * 1000) / 1000;
}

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
  });

  describe('TSSG Gatekeeper Enforcement', () => {
    it('should permit Cat A Oral OTC with 31 days shelf-life', () => {
      const result = evaluateTSSG(31, 30, 1);
      assert.equal(result.eligible, true);
    });

    it('should reject Cat A Oral OTC at exact 30 days cutoff boundary', () => {
      const result = evaluateTSSG(30, 30, 1);
      assert.equal(result.eligible, false);
      assert.equal(result.code, 'ERR_TSSG_VIOLATION');
    });

    it('should reject Cat B Eye drops with 59 days shelf-life (requires 60d)', () => {
      const result = evaluateTSSG(59, 60, 1);
      assert.equal(result.eligible, false);
      assert.equal(result.code, 'ERR_TSSG_VIOLATION');
    });

    it('should block purchase with quantity Q > 1 regardless of shelf-life', () => {
      const result = evaluateTSSG(60, 30, 2);
      assert.equal(result.eligible, false);
      assert.equal(result.code, 'ERR_QUANTITY_LIMIT_EXCEEDED');
    });
  });

  describe('Multi-Objective Geospatial Proximity Scoring', () => {
    it('should calculate balanced score for deal within radius', () => {
      // 1000m out of 5000m, 50% discount, 90% store reliability
      const score = calculateGeospatialScore(1000, 5000, 0.50, 0.90);
      // w1 * (1 - 1000/5000) = 0.45 * 0.8 = 0.36
      // w2 * 0.50 = 0.35 * 0.5 = 0.175
      // w3 * 0.90 = 0.20 * 0.9 = 0.18
      // sum = 0.715
      assert.equal(score, 0.715);
    });

    it('should return 0 for items beyond radius (bounding box guard)', () => {
      const score = calculateGeospatialScore(5500, 5000, 0.75, 1.0);
      assert.equal(score, 0);
    });
  });
});
