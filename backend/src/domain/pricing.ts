/**
 * Dynamic Markdown & Expiry Decay Model
 * Formula: D(Δt) = D_min + (D_max - D_min) * (1 - (Δt_clamped - Δt_safe)/(Δt_window - Δt_safe))^gamma
 */
export function calculateClampedDecay(
  deltaT: number,
  deltaTSafe: number,
  deltaTWindow: number = 90,
  dMin: number = 0.20,
  dMax: number = 0.75,
  gamma: number = 1.8
): number {
  if (deltaTWindow <= deltaTSafe) {
    return dMax;
  }
  const deltaTClamped = Math.min(deltaTWindow, Math.max(deltaTSafe, deltaT));
  const ratio = (deltaTClamped - deltaTSafe) / (deltaTWindow - deltaTSafe);
  const discount = dMin + (dMax - dMin) * Math.pow(1 - ratio, gamma);
  return Math.round(discount * 1000) / 1000;
}

export function calculateListingPrice(
  baseRetailPrice: number,
  discountRate: number
): number {
  const price = baseRetailPrice * (1 - discountRate);
  return Math.round(price * 100) / 100;
}
