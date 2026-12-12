const mongoose = require('mongoose');

const infirmaryVisitSchema = new mongoose.Schema(
  {
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true, index: true },
    studentName: { type: String, required: true, trim: true },
    studentEmail: { type: String, default: '', lowercase: true, trim: true },
    parentEmail: { type: String, default: '', lowercase: true, trim: true },
    gradeClass: { type: String, default: '', trim: true },
    section: { type: String, default: '', trim: true },
    symptoms: { type: String, required: true, trim: true },
    temperature: { type: String, default: '', trim: true },
    treatmentGiven: { type: String, default: '', trim: true },
    disposition: {
      type: String,
      enum: ['RESTING_IN_CLINIC', 'RETURNED_TO_CLASS', 'PARENT_PICKUP_REQUIRED', 'HOSPITAL_REFERRAL'],
      default: 'RESTING_IN_CLINIC',
    },
    parentNotified: { type: Boolean, default: false },
    checkInAt: { type: Date, default: Date.now },
    checkOutAt: { type: Date, default: null },
    attendedBy: { type: String, default: '', trim: true },
  },
  { timestamps: true }
);

infirmaryVisitSchema.index({ institutionId: 1, checkInAt: -1 });

module.exports = mongoose.model('InfirmaryVisit', infirmaryVisitSchema);
