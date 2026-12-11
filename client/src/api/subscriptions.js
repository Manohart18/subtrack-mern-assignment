const BASE_URL = '/api/subscriptions';

async function request(path = '', { body, ...options } = {}) {
  let response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      ...options,
      ...(body && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
    });
  } catch {
    throw new Error('Could not reach the server. Check that the API is running.');
  }

  if (response.status === 204) return null;

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error(data?.message ?? 'The server is not responding. Please try again.');
    error.fields = data?.errors ?? {}; // field name -> message, from the validation handler
    throw error;
  }
  return data;
}

export function listSubscriptions(filters) {
  const activeFilters = Object.entries(filters).filter(([, value]) => value);
  return request(`?${new URLSearchParams(activeFilters)}`);
}

export const getSummary = () => request('/summary');
export const createSubscription = (body) => request('', { method: 'POST', body });
export const updateSubscription = (id, body) => request(`/${id}`, { method: 'PATCH', body });
export const deleteSubscription = (id) => request(`/${id}`, { method: 'DELETE' });
export const renewSubscription = (id) => request(`/${id}/renew`, { method: 'POST' });
