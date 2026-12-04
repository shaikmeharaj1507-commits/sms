const mongoose = require('mongoose');

const attachmentSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 180 },
    mimeType: { type: String, default: 'application/octet-stream', trim: true },
    size: { type: Number, default: 0 },
    dataUrl: { type: String, required: true },
  },
  { _id: false }
);

const replySchema = new mongoose.Schema(
  {
    senderId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    senderName: { type: String, required: true, trim: true },
    senderEmail: { type: String, default: '', trim: true },
    senderRole: { type: String, required: true, trim: true },
    institutionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Institution', default: null },
    institutionName: { type: String, default: '', trim: true },
    message: { type: String, default: '', trim: true },
    attachments: { type: [attachmentSchema], default: [] },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const platformNoticeSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Notice title is required'],
      trim: true,
    },
    message: {
      type: String,
      default: '',
      trim: true,
    },
    category: {
      type: String,
      enum: ['PAYMENT_DUE', 'ACCESS_WARNING', 'SUBSCRIPTION', 'SUPPORT', 'ANNOUNCEMENT', 'GENERAL'],
      default: 'ANNOUNCEMENT',
    },
    priority: {
      type: String,
      enum: ['Normal', 'Important', 'Urgent'],
      default: 'Normal',
    },
    direction: {
      type: String,
      enum: ['SUPER_ADMIN_TO_SCHOOL', 'SCHOOL_TO_SUPER_ADMIN'],
      required: true,
    },
    isDraft: {
      type: Boolean,
      default: false,
      index: true,
    },
    senderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    senderName: {
      type: String,
      default: 'Platform Super Admin',
      trim: true,
    },
    senderEmail: {
      type: String,
      default: '',
      trim: true,
    },
    senderRole: {
      type: String,
      default: 'SUPER_ADMIN',
    },
    // Isolated school scope: when direction is SCHOOL_TO_SUPER_ADMIN or targeting a single school, always set!
    // NOTE: We intentionally avoid relying solely on generic tenantPlugin filter so SUPER_ADMIN broadcasts
    // (targetAllInstitutions: true) can cleanly be read alongside institution-specific messages.
    targetInstitutionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Institution',
      index: true,
      default: null,
    },
    targetInstitutionName: {
      type: String,
      default: '',
    },
    targetInstitutionCode: {
      type: String,
      default: '',
    },
    targetAllInstitutions: {
      type: Boolean,
      default: false,
    },
    status: {
      type: String,
      enum: ['DRAFT', 'OPEN', 'ACKNOWLEDGED', 'RESOLVED'],
      default: 'OPEN',
    },
    attachments: {
      type: [attachmentSchema],
      default: [],
    },
    replies: {
      type: [replySchema],
      default: [],
    },
    lastRepliedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('PlatformNotice', platformNoticeSchema);
