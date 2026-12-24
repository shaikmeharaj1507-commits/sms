const mongoose = require('mongoose');

const demoPolicySectionSchema = new mongoose.Schema({
  id: String,
  title: String,
  text: String,
  critical: Boolean,
}, { _id: false });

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
  campusImage: { type: String, default: '' },
  campusImageMeta: {
    fileName: { type: String, default: '' },
    mimeType: { type: String, default: '' },
    sizeBytes: { type: Number, default: 0 },
    width: { type: Number, default: 0 },
    height: { type: Number, default: 0 },
    uploadedAt: { type: Date, default: null },
    uploadedBy: { type: String, default: '' },
  },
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
  demoStatus: {
    type: String,
    enum: ['NONE', 'PENDING_REVIEW', 'REJECTED', 'ACTIVE', 'GRACE', 'LOCKED', 'CONVERTED'],
    default: 'NONE',
    index: true,
  },
  demoAppliedAt: { type: Date, default: null },
  demoPolicyVersion: { type: String, default: '' },
  demoPolicyAcceptedAt: { type: Date, default: null },
  demoPolicySnapshot: { type: [demoPolicySectionSchema], default: [] },
  demoPrivacyAccepted: { type: Boolean, default: false },
  demoTermsAccepted: { type: Boolean, default: false },
  demoRepresentativeConfirmed: { type: Boolean, default: false },
  demoApprovedAt: { type: Date, default: null },
  demoApprovedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  demoStartsAt: { type: Date, default: null },
  demoEndsAt: { type: Date, default: null },
  demoGraceEndsAt: { type: Date, default: null },
  demoReviewedAt: { type: Date, default: null },
  demoReviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  demoReviewNote: { type: String, default: '', maxlength: 1000 },
  demoReminderKeys: { type: [String], default: [] },
  demoManualUnlockUntil: { type: Date, default: null },
  demoManualUnlockReason: { type: String, default: '', maxlength: 1000 },
  subscriptionRequestedPlanId: { type: mongoose.Schema.Types.ObjectId, ref: 'SubscriptionPlan', default: null },
  subscriptionRequestedPlanCode: { type: String, default: '', uppercase: true, trim: true },
  subscriptionRequestedBillingCycle: { type: String, enum: ['MONTHLY', 'YEARLY', null], default: null },
  subscriptionRequestedAt: { type: Date, default: null },
  subscriptionRequestNote: { type: String, default: '', maxlength: 1000 },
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
