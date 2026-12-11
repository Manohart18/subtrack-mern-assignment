import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDatabase } from '../src/config/db.js';
import { Subscription } from '../src/models/Subscription.js';
import { startOfUtcDay, addDays } from '../src/utils/billing.js';

const inDays = (days) => addDays(startOfUtcDay(), days);

const samples = [
  { name: 'Netflix', category: 'Entertainment', cost: 499, billingCycle: 'monthly', nextRenewal: inDays(2) },
  { name: 'Spotify', category: 'Entertainment', cost: 119, billingCycle: 'monthly', nextRenewal: inDays(-1) },
  { name: 'Domain name', category: 'Software', cost: 899, billingCycle: 'yearly', nextRenewal: inDays(6) },
  { name: 'Home broadband', category: 'Utilities', cost: 799, billingCycle: 'monthly', nextRenewal: inDays(14) },
  { name: 'Gym', category: 'Health', cost: 1500, billingCycle: 'monthly', nextRenewal: inDays(20) },
  { name: 'Online course', category: 'Education', cost: 4800, billingCycle: 'yearly', nextRenewal: inDays(90) },
  { name: 'Old cloud storage', category: 'Software', cost: 130, billingCycle: 'monthly', nextRenewal: inDays(30), status: 'cancelled' },
];

async function seed() {
  await connectDatabase(process.env.MONGODB_URI);
  if ((await Subscription.countDocuments()) > 0) {
    console.log('Database already has subscriptions, so no sample data was added.');
    return;
  }
  await Subscription.insertMany(samples);
  console.log(`Added ${samples.length} sample subscriptions.`);
}

seed()
  .catch((error) => {
    console.error(`Seeding failed: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
