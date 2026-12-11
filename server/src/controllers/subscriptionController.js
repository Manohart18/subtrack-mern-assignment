import { Subscription, CATEGORIES, STATUSES } from '../models/Subscription.js';
import HttpError from '../utils/HttpError.js';
import { startOfUtcDay, addDays, nextRenewalDate } from '../utils/billing.js';

const EDITABLE_FIELDS = ['name', 'category', 'cost', 'billingCycle', 'nextRenewal', 'status', 'notes'];
const DUE_SOON_DAYS = 7;
const SORTS = ['nextRenewal', 'cost', 'name'];

// Converts every billing cycle to a monthly cost so they can be compared and added together.
const MONTHLY_COST = {
  $switch: {
    branches: [
      { case: { $eq: ['$billingCycle', 'weekly'] }, then: { $divide: [{ $multiply: ['$cost', 52] }, 12] } },
      { case: { $eq: ['$billingCycle', 'yearly'] }, then: { $divide: ['$cost', 12] } },
    ],
    default: '$cost',
  },
};

// Only copies known fields, so clients cannot set _id, createdAt, etc.
function pickEditable(body = {}) {
  return Object.fromEntries(
    EDITABLE_FIELDS.filter((field) => body[field] !== undefined).map((field) => [field, body[field]])
  );
}

function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function findOrFail(id) {
  const subscription = await Subscription.findById(id);
  if (!subscription) throw new HttpError(404, 'Subscription not found');
  return subscription;
}

function findSorted(filter, sort) {
  if (sort === 'cost') {
    // The monthly cost is not stored, so it is worked out for sorting and then removed.
    return Subscription.aggregate([
      { $match: filter },
      { $addFields: { monthlyCost: MONTHLY_COST } },
      { $sort: { monthlyCost: -1, name: 1 } },
      { $project: { monthlyCost: 0 } },
    ]);
  }
  if (sort === 'name') {
    // Strength 2 compares letters without regard to case.
    return Subscription.find(filter).sort({ name: 1, nextRenewal: 1 }).collation({ locale: 'en', strength: 2 });
  }
  return Subscription.find(filter).sort({ nextRenewal: 1, name: 1 });
}

export async function listSubscriptions(req, res) {
  const { search, category, status, sort = 'nextRenewal' } = req.query;
  const filter = {};

  if (search) filter.name = { $regex: escapeRegex(String(search).trim()), $options: 'i' };
  if (category) {
    if (!CATEGORIES.includes(category)) throw new HttpError(400, 'Unknown category');
    filter.category = category;
  }
  if (status) {
    if (!STATUSES.includes(status)) throw new HttpError(400, 'Unknown status');
    filter.status = status;
  }
  if (!SORTS.includes(sort)) throw new HttpError(400, 'Unknown sort');

  res.json(await findSorted(filter, sort));
}

export async function getSubscription(req, res) {
  res.json(await findOrFail(req.params.id));
}

export async function createSubscription(req, res) {
  const subscription = await Subscription.create(pickEditable(req.body));
  res.status(201).json(subscription);
}

export async function updateSubscription(req, res) {
  const subscription = await findOrFail(req.params.id);
  subscription.set(pickEditable(req.body));
  await subscription.save(); // save() runs the schema validators
  res.json(subscription);
}

export async function deleteSubscription(req, res) {
  const subscription = await findOrFail(req.params.id);
  await subscription.deleteOne();
  res.status(204).end();
}

export async function renewSubscription(req, res) {
  const subscription = await findOrFail(req.params.id);
  if (subscription.status !== 'active') {
    throw new HttpError(409, 'Only active subscriptions can be renewed');
  }
  subscription.nextRenewal = nextRenewalDate(subscription.nextRenewal, subscription.billingCycle);
  subscription.$locals.renewing = true; // a renewal may go past the limit on entered dates
  await subscription.save();
  res.json(subscription);
}

export async function getSummary(req, res) {
  const dueBefore = addDays(startOfUtcDay(), DUE_SOON_DAYS + 1);

  const [byCategory, dueSoon] = await Promise.all([
    Subscription.aggregate([
      { $match: { status: 'active' } },
      { $group: { _id: '$category', monthlyCost: { $sum: MONTHLY_COST }, count: { $sum: 1 } } },
      { $sort: { monthlyCost: -1 } },
      { $project: { _id: 0, category: '$_id', monthlyCost: 1, count: 1 } },
    ]),
    // Includes overdue renewals: anything before the end of the 7-day window.
    Subscription.find({ status: 'active', nextRenewal: { $lt: dueBefore } }).sort({ nextRenewal: 1 }),
  ]);

  const monthlyTotal = byCategory.reduce((sum, item) => sum + item.monthlyCost, 0);
  res.json({
    monthlyTotal,
    yearlyTotal: monthlyTotal * 12,
    activeCount: byCategory.reduce((sum, item) => sum + item.count, 0),
    byCategory,
    dueSoon,
  });
}
