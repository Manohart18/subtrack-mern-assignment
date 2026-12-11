import { daysUntil, dueLabel } from './format.js';
import { validateSubscription } from './validate.js';

const now = new Date('2026-12-11T10:00:00Z');

test('daysUntil counts whole calendar days', () => {
  expect(daysUntil('2026-12-11T00:00:00Z', now)).toBe(0);
  expect(daysUntil('2026-12-18T00:00:00Z', now)).toBe(7);
  expect(daysUntil('2026-12-09T00:00:00Z', now)).toBe(-2);
});

test.each([
  ['2026-12-09', '2 days overdue'],
  ['2026-12-10', '1 day overdue'],
  ['2026-12-11', 'Due today'],
  ['2026-12-12', 'Due tomorrow'],
  ['2026-12-20', 'In 9 days'],
])('dueLabel(%s) is "%s"', (date, label) => {
  expect(dueLabel(date, now)).toBe(label);
});

test('validateSubscription reports empty and invalid fields', () => {
  expect(Object.keys(validateSubscription({ name: ' ', cost: '', nextRenewal: '' }))).toEqual([
    'name',
    'cost',
    'nextRenewal',
  ]);
  expect(validateSubscription({ name: 'A', cost: '0', nextRenewal: '2027-01-01' })).toHaveProperty('cost');
  expect(validateSubscription({ name: 'A', cost: '9.5', nextRenewal: '2027-01-01' })).toEqual({});
});
