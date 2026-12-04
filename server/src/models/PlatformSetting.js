const mongoose = require('mongoose');

const platformSettingSchema = new mongoose.Schema(
  {
    platformName: {
      type: String,
      default: 'Edu Sync AI',
      trim: true,
    },
    platformTagline: {
      type: String,
      default: 'Multi-Tenant School & College OS',
      trim: true,
    },
    supportEmail: {
      type: String,
      default: 'support@edusync.ai',
      trim: true,
    },
    supportPhone: {
      type: String,
      default: '',
      trim: true,
    },
    defaultCurrencySymbol: {
      type: String,
      default: '₹',
      trim: true,
    },
    requirePaymentBeforeActivation: {
      type: Boolean,
      default: true,
    },
    defaultGraceDays: {
      type: Number,
      default: 7,
      min: 0,
    },
    billingTermsNote: {
      type: String,
      default: 'Schools must maintain an active Monthly or Yearly SaaS subscription for uninterrupted portal access.',
      trim: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('PlatformSetting', platformSettingSchema);
