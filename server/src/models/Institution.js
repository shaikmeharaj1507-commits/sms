const mongoose = require('mongoose');

const institutionSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Institution name is required'],
    trim: true,
  },
  code: {
    type: String,
    required: [true, 'Institution code is required'],
    unique: true,
    uppercase: true,
    trim: true,
  },
  type: {
    type: String,
    enum: ['SCHOOL', 'COLLEGE'],
    default: 'SCHOOL',
  },
  gradeRange: {
    type: String,
    enum: ['1-10', '1-5', '5-10'],
    default: '1-10',
  },
  address: { type: String, default: '' },
  phone: { type: String, default: '' },
  email: { type: String, default: '' },
  website: { type: String, default: '' },
  affiliation: { type: String, default: '' },
  principalName: { type: String, default: '' },
  principalEmail: { type: String, default: '' },
  principalPhone: { type: String, default: '' },
  establishedYear: { type: String, default: '' },
  about: { type: String, default: '' },
  logo: { type: String, default: '' },
  isActive: {
    type: Boolean,
    default: true,
  },
  suspendedReason: {
    type: String,
    default: '',
  },
  planId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'SubscriptionPlan',
    default: null,
  },
  planCode: {
    type: String,
    default: '',
    uppercase: true,
    trim: true,
  },
  planName: {
    type: String,
    default: '',
    trim: true,
  },
  billingCycle: {
    type: String,
    enum: ['MONTHLY', 'YEARLY', 'TRIAL', 'CUSTOM'],
    default: 'MONTHLY',
  },
  subscriptionStatus: {
    type: String,
    enum: ['ACTIVE', 'PENDING_PAYMENT', 'TRIAL', 'EXPIRED', 'SUSPENDED'],
    default: 'ACTIVE',
  },
  amountPaid: {
    type: Number,
    default: 0,
  },
  paymentReference: {
    type: String,
    default: '',
  },
  lastPaymentDate: {
    type: Date,
    default: null,
  },
  subscriptionStartDate: {
    type: Date,
    default: null,
  },
  subscriptionEndDate: {
    type: Date,
    default: null,
  },
  extraStudentQuota: {
    type: Number,
    default: 0,
    min: 0,
  },
  customStudentLimit: {
    type: Number,
    default: null,
  },
  extraStaffQuota: {
    type: Number,
    default: 0,
    min: 0,
  },
  customStaffLimit: {
    type: Number,
    default: null,
  },
  unlockedFeatures: {
    type: [String],
    default: [],
  },
}, { timestamps: true });

module.exports = mongoose.model('Institution', institutionSchema);
