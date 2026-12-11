import { dueLabel, formatCurrency, formatDate } from '../utils/format.js';

export default function SubscriptionTable({ subscriptions, onEdit, onDelete }) {
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Name</th>
            <th>Category</th>
            <th className="number">Cost</th>
            <th>Next renewal</th>
            <th>
              <span className="visually-hidden">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {subscriptions.map((item) => {
            const isActive = item.status === 'active';
            return (
              <tr key={item._id} className={isActive ? '' : 'cancelled'}>
                <td>
                  <strong>{item.name}</strong>
                  {item.notes && <span className="muted">{item.notes}</span>}
                </td>
                <td>{item.category}</td>
                <td className="number">
                  {formatCurrency(item.cost)}
                  <span className="muted">{item.billingCycle}</span>
                </td>
                <td>
                  {isActive ? formatDate(item.nextRenewal) : 'Cancelled'}
                  {isActive && <span className="muted">{dueLabel(item.nextRenewal)}</span>}
                </td>
                <td className="actions">
                  <button type="button" onClick={() => onEdit(item)} aria-label={`Edit ${item.name}`}>
                    Edit
                  </button>
                  <button
                    type="button"
                    className="danger"
                    onClick={() => onDelete(item)}
                    aria-label={`Delete ${item.name}`}
                  >
                    Delete
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
