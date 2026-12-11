import { describe, expect, test } from 'vitest';
import { nextRenewalDate } from '../src/utils/billing.js';

const renew = (date, cycle) => nextRenewalDate(new Date(date), cycle).toISOString().slice(0, 10);

describe('nextRenewalDate', () => {
  test.each([
    ['2026-01-10', 'weekly', '2026-01-17'],
    ['2026-01-10', 'monthly', '2026-02-10'],
    ['2026-12-15', 'monthly', '2027-01-15'],
    ['2026-01-31', 'monthly', '2026-02-28'],
    ['2028-02-29', 'yearly', '2029-02-28'],
  ])('%s %s renews on %s', (date, cycle, expected) => {
    expect(renew(date, cycle)).toBe(expected);
  });

  test('rejects an unknown cycle', () => {
    expect(() => renew('2026-01-10', 'daily')).toThrow('Unknown billing cycle');
  });
});
