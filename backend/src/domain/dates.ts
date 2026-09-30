const MS_PER_DAY = 1000 * 60 * 60 * 24;
const PHNOM_PENH_TIMEZONE = 'Asia/Phnom_Penh';

/**
 * Calculates remaining whole days until expiration using calendar date-only math
 * in Asia/Phnom_Penh timezone (UTC+7). Avoids UTC midnight shifting errors.
 */
export function daysUntilExpiry(
  expiryDateInput: string | Date,
  nowInput: string | Date = new Date()
): number {
  const expiryDateStr = typeof expiryDateInput === 'string'
    ? expiryDateInput.slice(0, 10)
    : expiryDateInput.toLocaleDateString('en-CA', { timeZone: PHNOM_PENH_TIMEZONE });

  const nowDateStr = typeof nowInput === 'string'
    ? nowInput.slice(0, 10)
    : nowInput.toLocaleDateString('en-CA', { timeZone: PHNOM_PENH_TIMEZONE });

  const [expY, expM, expD] = expiryDateStr.split('-').map(Number);
  const [nowY, nowM, nowD] = nowDateStr.split('-').map(Number);

  const expUtc = Date.UTC(expY, expM - 1, expD);
  const nowUtc = Date.UTC(nowY, nowM - 1, nowD);

  return Math.round((expUtc - nowUtc) / MS_PER_DAY);
}
