const mongoose = require('mongoose');

const currentAcademicYear = () => {
  const y = new Date().getFullYear();
  return `${y}-${y + 1}`;
};

const feeInvoiceSchema = new mongoose.Schema(
  {
    institutionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Institution',
      default: null,
    },
    invoiceNumber: {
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
    section: {
      type: String,
      default: '',
    },
    feeStructureName: {
      type: String,
      default: 'General Tuition Fee',
    },
    academicYear: {
      type: String,
      default: currentAcademicYear,
    },
    totalAmount: {
      type: Number,
      required: true,
      default: 0,
    },
    discountAmount: {
      type: Number,
      default: 0,
    },
    paidAmount: {
      type: Number,
      default: 0,
    },
    dueAmount: {
      type: Number,
      default: 0,
    },
    status: {
      type: String,
      enum: ['PAID', 'PARTIALLY_PAID', 'UNPAID', 'OVERDUE'],
      default: 'UNPAID',
    },
    dueDate: {
      type: String,
      default: '',
    },
    breakdown: [
      {
        head: { type: String, required: true },
        amount: { type: Number, required: true },
      },
    ],
    remarks: {
      type: String,
      default: '',
    },
  },
  { timestamps: true }
);

feeInvoiceSchema.index({ institutionId: 1, invoiceNumber: 1 }, { unique: true });

module.exports = mongoose.model('FeeInvoice', feeInvoiceSchema);
