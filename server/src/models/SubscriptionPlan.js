const mongoose = require('mongoose');

const subscriptionPlanSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Package name is required'],
      trim: true,
    },
    code: {
      type: String,
      required: [true, 'Package code is required'],
      unique: true,
      uppercase: true,
      trim: true,
    },
    tagline: {
      type: String,
      default: '',
      trim: true,
    },
    description: {
      type: String,
      default: '',
      trim: true,
    },
    monthlyPrice: {
      type: Number,
      required: true,
      min: 0,
      default: 2999,
    },
    yearlyPrice: {
      type: Number,
      required: true,
      min: 0,
      default: 29990,
    },
    currencySymbol: {
      type: String,
      default: '₹',
      trim: true,
    },
    includedStudents: {
      type: Number,
      default: 300,
      min: 1,
    },
    includedStaff: {
      type: Number,
      default: 40,
      min: 1,
    },
    extraPerStudentMonthly: {
      type: Number,
      default: 10,
      min: 0,
    },
    features: {
      type: [String],
      default: [],
    },
    allowedFeatures: {
      type: [String],
      default: [],
    },
    badgeText: {
      type: String,
      default: '',
      trim: true,
    },
    isPopular: {
      type: Boolean,
      default: false,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    sortOrder: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('SubscriptionPlan', subscriptionPlanSchema);
