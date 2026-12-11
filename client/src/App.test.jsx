import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import * as api from './api/subscriptions.js';
import App from './App.jsx';

vi.mock('./api/subscriptions.js');

const netflix = {
  _id: '1',
  name: 'Netflix',
  category: 'Entertainment',
  cost: 499,
  billingCycle: 'monthly',
  nextRenewal: '2099-01-10T00:00:00.000Z',
  status: 'active',
  notes: '',
};
const emptySummary = { monthlyTotal: 0, yearlyTotal: 0, activeCount: 0, byCategory: [], dueSoon: [] };

beforeEach(() => {
  vi.resetAllMocks();
  api.listSubscriptions.mockResolvedValue([netflix]);
  api.getSummary.mockResolvedValue(emptySummary);
  // Simple stand-ins, so the tests do not depend on jsdom's dialog support.
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function close() {
    this.open = false;
  };
});

async function fillForm(user) {
  await user.click(screen.getByRole('button', { name: 'Add subscription' }));
  await user.type(screen.getByLabelText('Name'), 'Spotify');
  await user.type(screen.getByLabelText('Cost (₹)'), '119');
  await user.type(screen.getByLabelText('Next renewal'), '2027-01-01');
}

test('shows subscriptions from the API', async () => {
  render(<App />);
  expect(await screen.findByText('Netflix')).toBeInTheDocument();
});

test('shows an error when the API fails, then recovers', async () => {
  api.listSubscriptions.mockRejectedValueOnce(new Error('Could not reach the server.'));
  render(<App />);
  expect(await screen.findByRole('alert')).toHaveTextContent('Could not reach the server.');
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByText('Netflix')).toBeInTheDocument();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

test('does not submit an invalid form', async () => {
  const user = userEvent.setup();
  render(<App />);
  await user.click(screen.getByRole('button', { name: 'Add subscription' }));
  await user.click(screen.getByRole('button', { name: 'Save subscription' }));
  expect(screen.getByText('Name is required')).toBeInTheDocument();
  expect(api.createSubscription).not.toHaveBeenCalled();
});

test('creates a subscription, closes the form and reloads', async () => {
  const user = userEvent.setup();
  api.createSubscription.mockResolvedValue({});
  render(<App />);
  await screen.findByText('Netflix');
  await fillForm(user);
  await user.click(screen.getByRole('button', { name: 'Save subscription' }));

  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(api.createSubscription).toHaveBeenCalledWith(
    expect.objectContaining({ name: 'Spotify', cost: 119, nextRenewal: '2027-01-01' })
  );
  await waitFor(() => expect(api.listSubscriptions).toHaveBeenCalledTimes(2));
});

test('shows validation errors returned by the server', async () => {
  const user = userEvent.setup();
  api.createSubscription.mockRejectedValue(
    Object.assign(new Error('Please fix the highlighted fields'), { fields: { name: 'Name is taken' } })
  );
  render(<App />);
  await fillForm(user);
  await user.click(screen.getByRole('button', { name: 'Save subscription' }));
  expect(await screen.findByText('Name is taken')).toBeInTheDocument();
});

test('deletes only after confirmation', async () => {
  const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
  render(<App />);
  const button = await screen.findByRole('button', { name: 'Delete Netflix' });
  await userEvent.click(button);
  expect(api.deleteSubscription).not.toHaveBeenCalled();
  await userEvent.click(button);
  expect(api.deleteSubscription).toHaveBeenCalledWith('1');
  confirm.mockRestore();
});
