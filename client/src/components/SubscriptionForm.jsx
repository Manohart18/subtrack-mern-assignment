import { useEffect, useRef, useState } from 'react';
import { BILLING_CYCLES, CATEGORIES, STATUSES } from '../constants.js';
import { capitalize } from '../utils/format.js';
import { validateSubscription } from '../utils/validate.js';

const EMPTY = {
  name: '',
  category: CATEGORIES[0],
  cost: '',
  billingCycle: 'monthly',
  nextRenewal: '',
  status: 'active',
  notes: '',
};

function toFormValues(subscription) {
  if (!subscription) return EMPTY;
  return {
    name: subscription.name,
    category: subscription.category,
    cost: String(subscription.cost),
    billingCycle: subscription.billingCycle,
    nextRenewal: subscription.nextRenewal.slice(0, 10), // date inputs need YYYY-MM-DD
    status: subscription.status,
    notes: subscription.notes,
  };
}

function Field({ label, name, error, children }) {
  return (
    <div className="field">
      <label htmlFor={name}>{label}</label>
      {children}
      {error && (
        <p className="field-error" id={`${name}-error`}>
          {error}
        </p>
      )}
    </div>
  );
}

export default function SubscriptionForm({ subscription, onSave, onClose }) {
  const [values, setValues] = useState(() => toFormValues(subscription));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const dialogRef = useRef(null);

  // showModal() keeps focus inside the dialog and lets Escape close it.
  useEffect(() => {
    const dialog = dialogRef.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  const inputProps = (name) => ({
    id: name,
    name,
    value: values[name],
    onChange: (event) => setValues((current) => ({ ...current, [name]: event.target.value })),
    'aria-invalid': Boolean(errors[name]),
    'aria-describedby': errors[name] ? `${name}-error` : undefined,
  });

  async function handleSubmit(event) {
    event.preventDefault();
    const found = validateSubscription(values, subscription?.nextRenewal.slice(0, 10));
    setErrors(found);
    setFormError('');
    if (Object.keys(found).length > 0) return;

    setSaving(true);
    try {
      await onSave({ ...values, cost: Number(values.cost) });
    } catch (error) {
      setErrors(error.fields ?? {});
      setFormError(error.message);
      setSaving(false);
    }
  }

  function handleCancel(event) {
    event.preventDefault(); // let React remove the dialog instead of the browser hiding it
    onClose();
  }

  return (
    <dialog ref={dialogRef} onCancel={handleCancel} aria-labelledby="form-title">
      <form onSubmit={handleSubmit} noValidate>
        <h2 id="form-title">{subscription ? 'Edit subscription' : 'Add subscription'}</h2>
        {formError && (
          <p className="alert" role="alert">
            {formError}
          </p>
        )}

        <Field label="Name" name="name" error={errors.name}>
          <input {...inputProps('name')} maxLength={60} />
        </Field>

        <div className="field-row">
          <Field label="Cost (₹)" name="cost" error={errors.cost}>
            <input {...inputProps('cost')} type="number" min="0" step="0.01" />
          </Field>
          <Field label="Billing cycle" name="billingCycle" error={errors.billingCycle}>
            <select {...inputProps('billingCycle')}>
              {BILLING_CYCLES.map((cycle) => (
                <option key={cycle} value={cycle}>
                  {capitalize(cycle)}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <div className="field-row">
          <Field label="Category" name="category" error={errors.category}>
            <select {...inputProps('category')}>
              {CATEGORIES.map((category) => (
                <option key={category}>{category}</option>
              ))}
            </select>
          </Field>
          <Field label="Next renewal" name="nextRenewal" error={errors.nextRenewal}>
            <input {...inputProps('nextRenewal')} type="date" />
          </Field>
        </div>

        {subscription && (
          <Field label="Status" name="status" error={errors.status}>
            <select {...inputProps('status')}>
              {STATUSES.map((status) => (
                <option key={status} value={status}>
                  {capitalize(status)}
                </option>
              ))}
            </select>
          </Field>
        )}

        <Field label="Notes (optional)" name="notes" error={errors.notes}>
          <textarea {...inputProps('notes')} rows={2} maxLength={300} />
        </Field>

        <div className="form-actions">
          <button type="button" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="primary" disabled={saving}>
            {saving ? 'Saving…' : 'Save subscription'}
          </button>
        </div>
      </form>
    </dialog>
  );
}
