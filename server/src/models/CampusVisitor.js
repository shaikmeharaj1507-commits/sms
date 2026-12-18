const mongoose = require('mongoose');

const campusVisitorSchema = new mongoose.Schema(
  {
    visitorName: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    purpose: {
      type: String,
      enum: ['ADMISSION_INQUIRY', 'PARENT_MEETING', 'VENDOR', 'DELIVERY', 'OFFICIAL'],
      default: 'PARENT_MEETING',
    },
    personToMeetName: { type: String, required: true, trim: true },
    personToMeetRole: { type: String, default: '', trim: true },
    badgeNumber: { type: String, default: '', trim: true },
    idProofType: { type: String, default: 'Government ID', trim: true },
    notes: { type: String, default: '', trim: true },
    checkInAt: { type: Date, default: Date.now },
    checkOutAt: { type: Date, default: null },
    status: {
      type: String,
      enum: ['CHECKED_IN', 'CHECKED_OUT'],
      default: 'CHECKED_IN',
    },
    loggedBy: { type: String, default: '', trim: true },
    institutionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Institution',
      index: true,
      default: null,
    },
  },
  { timestamps: true }
);

campusVisitorSchema.index({ institutionId: 1, status: 1, checkInAt: -1 });

module.exports = mongoose.model('CampusVisitor', campusVisitorSchema);
