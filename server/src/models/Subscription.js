import mongoose from 'mongoose';
import { BILLING_CYCLES, latestRenewalDate } from '../utils/billing.js';

export const CATEGORIES = ['Entertainment', 'Software', 'Utilities', 'Education', 'Health', 'Other'];
export const STATUSES = ['active', 'cancelled'];

const subscriptionSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      maxlength: [60, 'Name must be 60 characters or fewer'],
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      enum: { values: CATEGORIES, message: 'Choose a valid category' },
    },
    cost: {
      type: Number,
      required: [true, 'Cost is required'],
      min: [0.01, 'Cost must be greater than 0'],
      max: [10000000, 'Cost is too large'],
    },
    billingCycle: {
      type: String,
      required: [true, 'Billing cycle is required'],
      enum: { values: BILLING_CYCLES, message: 'Choose a valid billing cycle' },
    },
    nextRenewal: {
      type: Date,
      required: [true, 'Next renewal date is required'],
      validate: {
        // Only checks a date someone entered: unchanged dates and renewals are allowed past the limit.
        validator(date) {
          return !this.isModified('nextRenewal') || this.$locals.renewing || date <= latestRenewalDate();
        },
        message: 'Next renewal date must be within the next 5 years',
      },
    },
    status: {
      type: String,
      enum: { values: STATUSES, message: 'Choose a valid status' },
      default: 'active',
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [300, 'Notes must be 300 characters or fewer'],
      default: '',
    },
  },
  { timestamps: true, versionKey: false }
);

// Supports the "due soon" query and filtering by status.
subscriptionSchema.index({ status: 1, nextRenewal: 1 });

export const Subscription = mongoose.model('Subscription', subscriptionSchema);
