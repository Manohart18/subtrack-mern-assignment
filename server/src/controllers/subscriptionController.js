import { Subscription, CATEGORIES, STATUSES } from '../models/Subscription.js';
import HttpError from '../utils/HttpError.js';
import { startOfUtcDay, addDays, nextRenewalDate } from '../utils/billing.js';

const EDITABLE_FIELDS = ['name', 'category', 'cost', 'billingCycle', 'nextRenewal', 'status', 'notes'];
const DUE_SOON_DAYS = 7;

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

export async function listSubscriptions(req, res) {
  const { search, category, status } = req.query;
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

  res.json(await Subscription.find(filter).sort({ nextRenewal: 1, name: 1 }));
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
  await subscription.save();
  res.json(subscription);
}

export async function getSummary(req, res) {
  // Convert every billing cycle to a monthly cost so they can be added together.
  const monthlyCost = {
    $switch: {
      branches: [
        { case: { $eq: ['$billingCycle', 'weekly'] }, then: { $divide: [{ $multiply: ['$cost', 52] }, 12] } },
        { case: { $eq: ['$billingCycle', 'yearly'] }, then: { $divide: ['$cost', 12] } },
      ],
      default: '$cost',
    },
  };
  const dueBefore = addDays(startOfUtcDay(), DUE_SOON_DAYS + 1);

  const [byCategory, dueSoon] = await Promise.all([
    Subscription.aggregate([
      { $match: { status: 'active' } },
      { $group: { _id: '$category', monthlyCost: { $sum: monthlyCost }, count: { $sum: 1 } } },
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
