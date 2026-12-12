const mongoose = require('mongoose');

const noticeSchema = new mongoose.Schema({
  title: {
    type: String,
    required: [true, 'Notice title is required'],
    trim: true,
  },
  content: {
    type: String,
    required: [true, 'Notice content is required'],
    trim: true,
  },
  audience: {
    type: String,
    default: 'All Students & Faculty',
    trim: true,
  },
  author: {
    type: String,
    default: 'Principal Office',
    trim: true,
  },
  authorEmail: {
    type: String,
    trim: true,
  },
  systemKey: { type: String, default: undefined, select: false },
  priority: {
    type: String,
    enum: ['Normal', 'Important', 'Urgent'],
    default: 'Normal',
  },
  date: {
    type: String,
    default: () => new Date().toISOString().split('T')[0],
  },
  status: {
    type: String,
    enum: ['Active', 'Archived'],
    default: 'Active',
  },
  readBy: [{
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    email: { type: String, lowercase: true, trim: true, default: '' },
    readAt: { type: Date, default: Date.now },
  }],
    institutionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Institution',
      index: true,
      default: null,
    },
}, { timestamps: true });

noticeSchema.index({ institutionId: 1, systemKey: 1 }, {
  unique: true,
  partialFilterExpression: { systemKey: { $type: 'string' } },
});

module.exports = mongoose.model('Notice', noticeSchema);

