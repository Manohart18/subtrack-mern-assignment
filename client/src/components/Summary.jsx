import { dueLabel, daysUntil, formatCurrency } from '../utils/format.js';

export default function Summary({ summary, onRenew }) {
  const { monthlyTotal, yearlyTotal, activeCount, byCategory, dueSoon } = summary;

  return (
    <section className="summary" aria-label="Summary">
      <div className="panel total">
        <h2>Monthly spend</h2>
        <p className="total-amount">{formatCurrency(monthlyTotal)}</p>
        <p className="muted">
          {formatCurrency(yearlyTotal)} a year across {activeCount} active{' '}
          {activeCount === 1 ? 'subscription' : 'subscriptions'}
        </p>
      </div>

      <div className="panel">
        <h2>Due in the next 7 days</h2>
        {dueSoon.length === 0 ? (
          <p className="muted">Nothing is due this week.</p>
        ) : (
          <ul className="due-list">
            {dueSoon.map((item) => (
              <li key={item._id}>
                <div>
                  <strong>{item.name}</strong>
                  <span className={daysUntil(item.nextRenewal) < 0 ? 'overdue' : 'muted'}>
                    {dueLabel(item.nextRenewal)}, {formatCurrency(item.cost)}
                  </span>
                </div>
                <button type="button" onClick={() => onRenew(item)} aria-label={`Mark ${item.name} as renewed`}>
                  Mark renewed
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="panel">
        <h2>Monthly cost by category</h2>
        {byCategory.length === 0 ? (
          <p className="muted">Add a subscription to see the split.</p>
        ) : (
          <ul className="category-list">
            {byCategory.map((item) => (
              <li key={item.category}>
                <span>{item.category}</span>
                <span>{formatCurrency(item.monthlyCost)}</span>
                <div className="bar" aria-hidden="true">
                  <div style={{ width: `${(item.monthlyCost / monthlyTotal) * 100}%` }} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
