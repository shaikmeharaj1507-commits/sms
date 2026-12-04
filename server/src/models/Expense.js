const mongoose = require('mongoose');

const expenseSchema = new mongoose.Schema(
  {
    institutionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Institution',
      default: null,
    },
    voucherNumber: {
      type: String,
      required: true,
    },
    category: {
      type: String,
      enum: [
        'Campus Utilities',
        'Laboratory Supplies',
        'Library Books',
        'Hostel & Mess Provisions',
        'Staff Honorarium',
        'Sports Equipment',
        'Maintenance & Repairs',
        'Administrative',
        'Transportation & Fuel',
      ],
      default: 'Campus Utilities',
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    amount: {
      type: Number,
      required: true,
      min: 1,
    },
    paymentMode: {
      type: String,
      enum: ['CASH', 'BANK_TRANSFER', 'CHEQUE', 'UPI / QR', 'CARD'],
      default: 'BANK_TRANSFER',
    },
    vendorName: {
      type: String,
      required: true,
    },
    paidDate: {
      type: String,
      default: () => new Date().toISOString().split('T')[0],
    },
    recordedBy: {
      type: String,
      default: 'Accounts Officer',
    },
    status: {
      type: String,
      enum: ['PAID', 'PENDING_APPROVAL', 'APPROVED', 'CANCELLED'],
      default: 'PAID',
    },
    remarks: {
      type: String,
      default: '',
    },
  },
  { timestamps: true }
);

expenseSchema.index({ institutionId: 1, voucherNumber: 1 }, { unique: true });

module.exports = mongoose.model('Expense', expenseSchema);
