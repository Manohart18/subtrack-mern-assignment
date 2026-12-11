import { useEffect, useState } from 'react';
import * as api from './api/subscriptions.js';
import Filters from './components/Filters.jsx';
import SubscriptionForm from './components/SubscriptionForm.jsx';
import SubscriptionTable from './components/SubscriptionTable.jsx';
import Summary from './components/Summary.jsx';

const NO_FILTERS = { search: '', category: '', status: '', sort: '' }; // an empty sort means the API default
const SEARCH_DELAY_MS = 250;

export default function App() {
  const [subscriptions, setSubscriptions] = useState(null); // null means "not loaded yet"
  const [summary, setSummary] = useState(null);
  const [filters, setFilters] = useState(NO_FILTERS);
  const [error, setError] = useState('');
  const [form, setForm] = useState(null); // null = closed, {} = add, { subscription } = edit
  const [reloadKey, setReloadKey] = useState(0); // increase it to fetch everything again

  const reload = () => setReloadKey((key) => key + 1);

  useEffect(() => {
    let ignore = false; // stops a slow, outdated response from replacing a newer one

    const timer = setTimeout(async () => {
      try {
        const [list, totals] = await Promise.all([api.listSubscriptions(filters), api.getSummary()]);
        if (ignore) return;
        setSubscriptions(list);
        setSummary(totals);
        setError('');
      } catch (err) {
        if (!ignore) setError(err.message);
      }
    }, filters.search ? SEARCH_DELAY_MS : 0);

    return () => {
      ignore = true;
      clearTimeout(timer);
    };
  }, [filters, reloadKey]);

  // Errors thrown here are caught and displayed by the form.
  async function handleSave(values) {
    if (form.subscription) await api.updateSubscription(form.subscription._id, values);
    else await api.createSubscription(values);
    setForm(null);
    reload();
  }

  async function runAction(action) {
    try {
      await action();
      reload();
    } catch (err) {
      setError(err.message);
    }
  }

  const handleRenew = (item) => runAction(() => api.renewSubscription(item._id));

  function handleDelete(item) {
    if (window.confirm(`Delete ${item.name}? This cannot be undone.`)) {
      runAction(() => api.deleteSubscription(item._id));
    }
  }

  const hasFilters = [filters.search, filters.category, filters.status].some(Boolean);

  return (
    <main>
      <header>
        <div>
          <h1>SubTrack</h1>
          <p className="muted">Know what you pay for, and when it renews.</p>
        </div>
        <button type="button" className="primary" onClick={() => setForm({})}>
          Add subscription
        </button>
      </header>

      {error && (
        <div className="alert" role="alert">
          <span>{error}</span>
          <button type="button" onClick={reload}>
            Try again
          </button>
        </div>
      )}

      {summary && <Summary summary={summary} onRenew={handleRenew} />}

      <section aria-label="Subscriptions">
        <Filters filters={filters} onChange={setFilters} />
        {subscriptions === null && !error && <p className="empty">Loading subscriptions…</p>}
        {subscriptions?.length === 0 && (
          <p className="empty">
            {hasFilters ? 'No subscriptions match these filters.' : 'No subscriptions yet. Add your first one.'}
          </p>
        )}
        {subscriptions?.length > 0 && (
          <SubscriptionTable
            subscriptions={subscriptions}
            onEdit={(subscription) => setForm({ subscription })}
            onDelete={handleDelete}
          />
        )}
      </section>

      {form && (
        <SubscriptionForm subscription={form.subscription} onSave={handleSave} onClose={() => setForm(null)} />
      )}
    </main>
  );
}
