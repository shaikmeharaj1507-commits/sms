const mongoose = require('mongoose');

const admissionInquirySchema = new mongoose.Schema(
  {
    applicantName: { type: String, required: true, trim: true },
    parentName: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    email: { type: String, default: '', lowercase: true, trim: true },
    targetGrade: { type: String, required: true, trim: true },
    source: {
      type: String,
      enum: ['WALK_IN', 'PHONE', 'WEBSITE', 'REFERRAL'],
      default: 'WALK_IN',
    },
    followUpDate: { type: String, default: '', trim: true },
    counselingNotes: { type: String, default: '', trim: true },
    status: {
      type: String,
      enum: ['NEW', 'CONTACTED', 'CAMPUS_VISIT', 'CONVERTED', 'CLOSED'],
      default: 'NEW',
    },
    convertedAdmissionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Admission', default: null },
    handledBy: { type: String, default: '', trim: true },
    institutionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Institution',
      index: true,
      default: null,
    },
  },
  { timestamps: true }
);

admissionInquirySchema.index({ institutionId: 1, status: 1, createdAt: -1 });

module.exports = mongoose.model('AdmissionInquiry', admissionInquirySchema);
