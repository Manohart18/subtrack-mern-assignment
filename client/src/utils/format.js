const DAY_MS = 24 * 60 * 60 * 1000;

const currency = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 2,
});

const dateFormat = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC', // renewal dates are stored as UTC midnight
});

export const formatCurrency = (amount) => currency.format(amount);
export const formatDate = (isoDate) => dateFormat.format(new Date(isoDate));
export const capitalize = (text) => text[0].toUpperCase() + text.slice(1);

export function daysUntil(isoDate, now = new Date()) {
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Math.round((new Date(isoDate).getTime() - today) / DAY_MS);
}

export function dueLabel(isoDate, now) {
  const days = daysUntil(isoDate, now);
  if (days < -1) return `${-days} days overdue`;
  if (days === -1) return '1 day overdue';
  if (days === 0) return 'Due today';
  if (days === 1) return 'Due tomorrow';
  return `In ${days} days`;
}
