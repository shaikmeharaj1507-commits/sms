const mongoose = require('mongoose');

const financeNotificationSchema = new mongoose.Schema(
  {
    institutionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Institution',
      default: null,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    message: {
      type: String,
      required: true,
    },
    type: {
      type: String,
      enum: ['FEE_REMINDER', 'DEADLINE_NOTICE', 'SCHOLARSHIP_ALERT', 'GENERAL_CIRCULAR'],
      default: 'FEE_REMINDER',
    },
    targetAudience: {
      type: String,
      enum: ['ALL_STUDENTS', 'FEE_DEFAULTERS', 'PARENTS', 'SCHOLARSHIP_HOLDERS'],
      default: 'ALL_STUDENTS',
    },
    gradeClass: {
      type: String,
      default: 'ALL',
    },
    priority: {
      type: String,
      enum: ['LOW', 'NORMAL', 'HIGH', 'URGENT'],
      default: 'NORMAL',
    },
    sentDate: {
      type: String,
      default: () => new Date().toISOString().split('T')[0],
    },
    sentBy: {
      type: String,
      default: 'Finance Department',
    },
    status: {
      type: String,
      enum: ['SENT', 'SCHEDULED'],
      default: 'SENT',
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('FinanceNotification', financeNotificationSchema);
