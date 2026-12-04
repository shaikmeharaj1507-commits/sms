const mongoose = require('mongoose');

const currentAcademicYear = () => {
  const y = new Date().getFullYear();
  return `${y}-${y + 1}`;
};

const scholarshipSchema = new mongoose.Schema(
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
    code: {
      type: String,
      required: true,
    },
    type: {
      type: String,
      enum: ['PERCENTAGE', 'FIXED_AMOUNT'],
      default: 'PERCENTAGE',
    },
    value: {
      type: Number,
      required: true,
      min: 0,
    },
    eligibilityCriteria: {
      type: String,
      default: 'Merit / Need based',
    },
    academicYear: {
      type: String,
      default: currentAcademicYear,
    },
    status: {
      type: String,
      enum: ['ACTIVE', 'INACTIVE'],
      default: 'ACTIVE',
    },
    recipients: [
      {
        studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Student' },
        studentName: { type: String, required: true },
        studentRoll: { type: String, required: true },
        gradeClass: { type: String, required: true },
        grantedDate: { type: String, default: () => new Date().toISOString().split('T')[0] },
        approvedBy: { type: String, default: 'Scholarship Committee' },
        status: { type: String, enum: ['ACTIVE', 'REVOKED'], default: 'ACTIVE' },
      },
    ],
  },
  { timestamps: true }
);

scholarshipSchema.index({ institutionId: 1, code: 1 }, { unique: true });

module.exports = mongoose.model('Scholarship', scholarshipSchema);
