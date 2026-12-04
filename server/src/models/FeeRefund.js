const mongoose = require('mongoose');

const feeRefundSchema = new mongoose.Schema(
  {
    institutionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Institution',
      default: null,
    },
    refundNumber: {
      type: String,
      required: true,
    },
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Student',
      default: null,
    },
    studentName: {
      type: String,
      required: true,
    },
    studentRoll: {
      type: String,
      required: true,
    },
    gradeClass: {
      type: String,
      required: true,
    },
    refundType: {
      type: String,
      enum: [
        'Caution Deposit Return',
        'Excess Fee Refund',
        'Admission Cancellation',
        'Hostel Caution Deposit',
        'Library Deposit Return',
      ],
      default: 'Caution Deposit Return',
    },
    amount: {
      type: Number,
      required: true,
      min: 1,
    },
    reason: {
      type: String,
      required: true,
    },
    paymentMode: {
      type: String,
      enum: ['BANK_TRANSFER', 'CHEQUE', 'CASH', 'UPI'],
      default: 'BANK_TRANSFER',
    },
    accountDetails: {
      type: String,
      default: '',
    },
    status: {
      type: String,
      enum: ['REQUESTED', 'APPROVED', 'DISBURSED', 'REJECTED'],
      default: 'REQUESTED',
    },
    requestedDate: {
      type: String,
      default: () => new Date().toISOString().split('T')[0],
    },
    disbursedDate: {
      type: String,
      default: '',
    },
    processedBy: {
      type: String,
      default: 'Senior Accountant',
    },
    remarks: {
      type: String,
      default: '',
    },
  },
  { timestamps: true }
);

feeRefundSchema.index({ institutionId: 1, refundNumber: 1 }, { unique: true });

module.exports = mongoose.model('FeeRefund', feeRefundSchema);
