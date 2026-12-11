export const BILLING_CYCLES = ['weekly', 'monthly', 'yearly'];
const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_YEARS_AHEAD = 5;

// All renewal dates are stored and compared as UTC midnight.
export function startOfUtcDay(date = new Date()) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

export function addDays(date, days) {
  return new Date(date.getTime() + days * DAY_MS);
}

// The furthest ahead a renewal date may be entered.
export function latestRenewalDate(now = new Date()) {
  return new Date(Date.UTC(now.getUTCFullYear() + MAX_YEARS_AHEAD, now.getUTCMonth(), now.getUTCDate()));
}

// Adds months but clamps to the last day, so 31 Jan + 1 month is 28/29 Feb, not 3 Mar.
function addMonths(date, months) {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + months;
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month, Math.min(date.getUTCDate(), lastDay)));
}

export function nextRenewalDate(date, billingCycle) {
  switch (billingCycle) {
    case 'weekly':
      return addDays(date, 7);
    case 'monthly':
      return addMonths(date, 1);
    case 'yearly':
      return addMonths(date, 12);
    default:
      throw new Error(`Unknown billing cycle: ${billingCycle}`);
  }
}
