const mongoose = require('mongoose');

const currentAcademicYear = () => {
  const y = new Date().getFullYear();
  return `${y}-${y + 1}`;
};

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
      default: currentAcademicYear,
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
      default: '',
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
