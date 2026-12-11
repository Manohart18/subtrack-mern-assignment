import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import app from '../src/app.js';
import { Subscription } from '../src/models/Subscription.js';
import { startOfUtcDay, addDays, latestRenewalDate } from '../src/utils/billing.js';

const BASE = '/api/subscriptions';
const inDays = (days) => addDays(startOfUtcDay(), days);
const valid = (overrides = {}) => ({
  name: 'Netflix',
  category: 'Entertainment',
  cost: 600,
  billingCycle: 'monthly',
  nextRenewal: '2027-01-31',
  ...overrides,
});

let mongo;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
});

afterEach(() => Subscription.deleteMany({}));

afterAll(async () => {
  await mongoose.disconnect();
  await mongo?.stop();
});

describe('create', () => {
  test('saves a subscription to the database', async () => {
    const res = await request(app).post(BASE).send(valid());
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ name: 'Netflix', status: 'active' });
    expect(await Subscription.countDocuments()).toBe(1);
  });

  test('returns an error for each missing field', async () => {
    const res = await request(app).post(BASE).send({});
    expect(res.status).toBe(400);
    expect(Object.keys(res.body.errors).sort()).toEqual(
      ['billingCycle', 'category', 'cost', 'name', 'nextRenewal']
    );
  });

  test.each([
    ['cost', -5],
    ['cost', 'abc'],
    ['category', 'Nope'],
    ['billingCycle', 'daily'],
    ['nextRenewal', 'not-a-date'],
    ['name', '   '],
  ])('rejects %s = %p', async (field, value) => {
    const res = await request(app).post(BASE).send(valid({ [field]: value }));
    expect(res.status).toBe(400);
    expect(res.body.errors).toHaveProperty(field);
    expect(await Subscription.countDocuments()).toBe(0);
  });

  test('handles a missing body and malformed JSON', async () => {
    expect((await request(app).post(BASE)).status).toBe(400);
    const res = await request(app).post(BASE).type('json').send('{"name":');
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/not valid JSON/);
  });

  test('ignores fields the client may not set', async () => {
    const res = await request(app).post(BASE).send(valid({ createdAt: '2000-01-01' }));
    expect(res.body.createdAt).not.toMatch(/^2000/);
  });
});

describe('renewal date limit', () => {
  const message = 'Next renewal date must be within the next 5 years';
  const inside = () => latestRenewalDate();
  const outside = () => addDays(latestRenewalDate(), 1);
  // Skips validation, to set up a date that renewals have already pushed past the limit.
  const createPastLimit = async () => {
    const subscription = new Subscription(valid({ nextRenewal: outside() }));
    await subscription.save({ validateBeforeSave: false });
    return subscription;
  };

  test('accepts a date exactly 5 years ahead', async () => {
    const res = await request(app).post(BASE).send(valid({ nextRenewal: inside() }));
    expect(res.status).toBe(201);
  });

  test('rejects a date one day further', async () => {
    const res = await request(app).post(BASE).send(valid({ nextRenewal: outside() }));
    expect(res.status).toBe(400);
    expect(res.body.errors.nextRenewal).toBe(message);
    expect(await Subscription.countDocuments()).toBe(0);
  });

  test('rejects an update past the limit', async () => {
    const { id } = await Subscription.create(valid());
    const res = await request(app).patch(`${BASE}/${id}`).send({ nextRenewal: outside() });
    expect(res.status).toBe(400);
    expect(res.body.errors.nextRenewal).toBe(message);
  });

  test('still renews when that goes past the limit', async () => {
    const { id } = await Subscription.create(valid({ nextRenewal: inside() }));
    const res = await request(app).post(`${BASE}/${id}/renew`);
    expect(res.status).toBe(200);
    expect(new Date(res.body.nextRenewal) > latestRenewalDate()).toBe(true);
  });

  test('allows other edits when the saved date is past the limit', async () => {
    const { id, nextRenewal } = await createPastLimit();
    const res = await request(app).patch(`${BASE}/${id}`).send({ name: 'Renamed', nextRenewal });
    expect(res.status).toBe(200);
    expect(res.body.name).toBe('Renamed');
  });
});

describe('list', () => {
  beforeEach(() =>
    Subscription.create([
      valid({ name: 'Netflix', nextRenewal: '2027-03-01' }),
      valid({ name: 'C++ course', category: 'Education', nextRenewal: '2027-02-01' }),
      valid({ name: 'Gym', category: 'Health', status: 'cancelled', nextRenewal: '2027-01-01' }),
    ])
  );

  const names = async (query) => (await request(app).get(BASE).query(query)).body.map((s) => s.name);

  test('orders by next renewal', async () => {
    expect(await names({})).toEqual(['Gym', 'C++ course', 'Netflix']);
  });

  test('searches, ignoring case and regex characters', async () => {
    expect(await names({ search: 'NET' })).toEqual(['Netflix']);
    expect(await names({ search: 'c++' })).toEqual(['C++ course']);
  });

  test('filters by category and status', async () => {
    expect(await names({ category: 'Education' })).toEqual(['C++ course']);
    expect(await names({ status: 'cancelled' })).toEqual(['Gym']);
  });

  test('rejects an unknown filter value', async () => {
    expect((await request(app).get(BASE).query({ status: 'paused' })).status).toBe(400);
  });

  test('accepts nextRenewal, the default sort', async () => {
    expect(await names({ sort: 'nextRenewal' })).toEqual(['Gym', 'C++ course', 'Netflix']);
  });

  test('sorts a filtered list', async () => {
    expect(await names({ status: 'active', sort: 'name' })).toEqual(['C++ course', 'Netflix']);
  });

  test.each(['price', '', 'Name'])('rejects sort = %p', async (sort) => {
    const res = await request(app).get(BASE).query({ sort });
    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Unknown sort');
  });

  test('rejects a repeated sort parameter', async () => {
    expect((await request(app).get(`${BASE}?sort=cost&sort=name`)).status).toBe(400);
  });
});

describe('sort', () => {
  const list = (sort) => request(app).get(BASE).query({ sort });

  test('orders by monthly equivalent cost, highest first', async () => {
    // Monthly equivalents: 300, 433.33 and 400, so the billed cost alone would give a different order.
    await Subscription.create([
      valid({ name: 'yearly', cost: 3600, billingCycle: 'yearly' }),
      valid({ name: 'weekly', cost: 100, billingCycle: 'weekly' }),
      valid({ name: 'monthly', cost: 400 }),
    ]);
    const res = await list('cost');
    expect(res.body.map((s) => s.name)).toEqual(['weekly', 'monthly', 'yearly']);
    expect(res.body[0]).not.toHaveProperty('monthlyCost');
    expect(res.body[0]).toHaveProperty('_id');
  });

  test('orders by name, ignoring case', async () => {
    await Subscription.create(['cherry', 'Banana', 'apple'].map((name) => valid({ name })));
    expect((await list('name')).body.map((s) => s.name)).toEqual(['apple', 'Banana', 'cherry']);
  });
});

describe('single subscription', () => {
  test('updates only the fields that were sent', async () => {
    const { id } = await Subscription.create(valid());
    const res = await request(app).patch(`${BASE}/${id}`).send({ cost: 700 });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ cost: 700, name: 'Netflix' });
    expect((await Subscription.findById(id)).cost).toBe(700);
  });

  test('does not save an invalid update', async () => {
    const { id } = await Subscription.create(valid());
    expect((await request(app).patch(`${BASE}/${id}`).send({ cost: 0 })).status).toBe(400);
    expect((await Subscription.findById(id)).cost).toBe(600);
  });

  test('deletes', async () => {
    const { id } = await Subscription.create(valid());
    expect((await request(app).delete(`${BASE}/${id}`)).status).toBe(204);
    expect((await request(app).get(`${BASE}/${id}`)).status).toBe(404);
  });

  test('renews by one billing cycle', async () => {
    const { id } = await Subscription.create(valid());
    const res = await request(app).post(`${BASE}/${id}/renew`);
    expect(res.body.nextRenewal).toBe('2027-02-28T00:00:00.000Z');
  });

  test('refuses to renew a cancelled subscription', async () => {
    const { id } = await Subscription.create(valid({ status: 'cancelled' }));
    expect((await request(app).post(`${BASE}/${id}/renew`)).status).toBe(409);
  });

  test('returns 400 for a malformed id and 404 for an unknown one', async () => {
    expect((await request(app).get(`${BASE}/123`)).status).toBe(400);
    expect((await request(app).get(`${BASE}/${new mongoose.Types.ObjectId()}`)).status).toBe(404);
  });
});

describe('summary', () => {
  test('is zero when there is no data', async () => {
    const res = await request(app).get(`${BASE}/summary`);
    expect(res.body).toEqual({ monthlyTotal: 0, yearlyTotal: 0, activeCount: 0, byCategory: [], dueSoon: [] });
  });

  test('converts cycles to monthly cost and leaves out cancelled items', async () => {
    await Subscription.create([
      valid({ cost: 600 }),
      valid({ cost: 1200, billingCycle: 'yearly', category: 'Software' }),
      valid({ cost: 12, billingCycle: 'weekly', category: 'Health' }),
      valid({ cost: 999, status: 'cancelled' }),
    ]);
    const { body } = await request(app).get(`${BASE}/summary`);
    expect(body.monthlyTotal).toBeCloseTo(600 + 100 + 52);
    expect(body.activeCount).toBe(3);
    expect(body.byCategory.map((c) => c.category)).toEqual(['Entertainment', 'Software', 'Health']);
  });

  test('due soon covers overdue up to 7 days ahead', async () => {
    await Subscription.create([
      valid({ name: 'overdue', nextRenewal: inDays(-1) }),
      valid({ name: 'day 7', nextRenewal: inDays(7) }),
      valid({ name: 'day 8', nextRenewal: inDays(8) }),
      valid({ name: 'cancelled', nextRenewal: inDays(1), status: 'cancelled' }),
    ]);
    const { body } = await request(app).get(`${BASE}/summary`);
    expect(body.dueSoon.map((s) => s.name)).toEqual(['overdue', 'day 7']);
  });
});

test('unknown routes return JSON 404', async () => {
  const res = await request(app).get('/api/nope');
  expect(res.status).toBe(404);
  expect(res.body.message).toMatch(/Route not found/);
});
