export interface TSSGParams {
  remainingDays: number;
  categorySafetyDays: number;
  courseDays?: number;
  quantity?: number;
}

export interface TSSGResult {
  eligible: boolean;
  code?: 'ERR_QUANTITY_LIMIT_EXCEEDED' | 'ERR_TSSG_VIOLATION';
  thresholdDays: number;
}

/**
 * Therapeutic Safety Shelf-Life Gatekeeper (TSSG)
 * Formula: Δt_safe = (Course Duration * Q) + Category Safety Buffer
 */
export function evaluateTSSG(params: TSSGParams): TSSGResult {
  const { remainingDays, categorySafetyDays, courseDays = 0, quantity = 1 } = params;

  if (quantity !== 1) {
    return {
      eligible: false,
      code: 'ERR_QUANTITY_LIMIT_EXCEEDED',
      thresholdDays: 0,
    };
  }

  const thresholdDays = courseDays * quantity + categorySafetyDays;

  if (remainingDays <= thresholdDays) {
    return {
      eligible: false,
      code: 'ERR_TSSG_VIOLATION',
      thresholdDays,
    };
  }

  return {
    eligible: true,
    thresholdDays,
  };
}
