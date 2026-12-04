const mongoose = require('mongoose');

const feePaymentSchema = new mongoose.Schema(
  {
    institutionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Institution',
      default: null,
    },
    receiptNumber: {
      type: String,
      required: true,
    },
    invoiceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'FeeInvoice',
      default: null,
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
    amountPaid: {
      type: Number,
      required: true,
      min: 1,
    },
    paymentMode: {
      type: String,
      enum: ['CASH', 'UPI / QR', 'BANK_TRANSFER', 'CHEQUE', 'CARD'],
      default: 'CASH',
    },
    transactionReference: {
      type: String,
      default: '',
    },
    paymentDate: {
      type: String,
      default: () => new Date().toISOString().split('T')[0],
    },
    collectedBy: {
      type: String,
      default: 'Chief Accountant',
    },
    status: {
      type: String,
      enum: ['COMPLETED', 'VOIDED'],
      default: 'COMPLETED',
    },
    remarks: {
      type: String,
      default: '',
    },
  },
  { timestamps: true }
);

feePaymentSchema.index({ institutionId: 1, receiptNumber: 1 }, { unique: true });

module.exports = mongoose.model('FeePayment', feePaymentSchema);
