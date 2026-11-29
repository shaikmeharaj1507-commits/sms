const mongoose = require('mongoose');

const feeStructureSchema = new mongoose.Schema(
  {
    institutionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Institution',
      default: null,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    academicYear: {
      type: String,
      default: '2026-2027',
    },
    gradeClass: {
      type: String,
      required: true,
    },
    frequency: {
      type: String,
      enum: ['ANNUAL', 'SEMESTER', 'QUARTERLY', 'MONTHLY'],
      default: 'ANNUAL',
    },
    heads: [
      {
        name: { type: String, required: true },
        amount: { type: Number, required: true, min: 0 },
        isOptional: { type: Boolean, default: false },
      },
    ],
    totalAmount: {
      type: Number,
      required: true,
      default: 0,
    },
    dueDate: {
      type: String,
      default: '2026-12-31',
    },
    lateFinePerDay: {
      type: Number,
      default: 50,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('FeeStructure', feeStructureSchema);
