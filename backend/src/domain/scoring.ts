/**
 * Multi-Objective Geospatial Proximity Scoring Model
 * S(u, s_i) = w1 * (1 - d/R) + w2 * Di + w3 * Rel(s_i)
 */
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
    return 0; // Guardrail: strictly outside bounding radius
  }
  const proximityFactor = Math.max(0, 1.0 - distanceMeters / radiusMeters);
  const normalizedRel = Math.min(1.0, Math.max(0.0, storeReliability));
  const score = w1 * proximityFactor + w2 * discountRate + w3 * normalizedRel;
  return Math.round(score * 1000) / 1000;
}
