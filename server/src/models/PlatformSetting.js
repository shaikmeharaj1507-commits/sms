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
    overviewCampusImages: [
      {
        schoolName: { type: String, trim: true, default: 'Edu Sync AI Showcase Campus' },
        schoolCode: { type: String, trim: true, uppercase: true, default: '' },
        institutionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Institution', default: null },
        imageUrl: { type: String, required: true },
        meta: {
          fileName: { type: String, default: '' },
          mimeType: { type: String, default: '' },
          sizeBytes: { type: Number, default: 0 },
          width: { type: Number, default: 0 },
          height: { type: Number, default: 0 },
          uploadedAt: { type: Date, default: Date.now },
          uploadedBy: { type: String, default: 'Super Admin' },
        },
        isActiveOnOverview: { type: Boolean, default: false },
      },
    ],
  },
  { timestamps: true }
);

module.exports = mongoose.model('PlatformSetting', platformSettingSchema);
