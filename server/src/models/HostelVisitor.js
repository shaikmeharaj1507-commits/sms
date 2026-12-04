const mongoose = require('mongoose');

const hostelVisitorSchema = new mongoose.Schema(
  {
    visitorPass: {
      type: String,
      required: true,
      trim: true,
    },
    visitorName: {
      type: String,
      required: [true, 'Visitor name is required'],
      trim: true,
    },
    visitorPhone: {
      type: String,
      required: [true, 'Visitor phone is required'],
      trim: true,
    },
    idProofType: {
      type: String,
      default: 'Aadhaar Card',
    },
    relationship: {
      type: String,
      default: 'Parent / Legal Guardian',
    },
    residentName: {
      type: String,
      required: [true, 'Resident student visited is required'],
      trim: true,
    },
    residentRoll: {
      type: String,
      default: '',
    },
    roomNo: {
      type: String,
      default: '',
    },
    blockName: {
      type: String,
      default: '',
    },
    purpose: {
      type: String,
      default: 'Family Visit / Delivering Essentials',
    },
    checkInDate: {
      type: String,
      default: () => new Date().toISOString().split('T')[0],
    },
    checkInTime: {
      type: String,
      default: '04:30 PM',
    },
    checkOutDate: {
      type: String,
      default: '',
    },
    checkOutTime: {
      type: String,
      default: '',
    },
    status: {
      type: String,
      enum: ['IN_CAMPUS', 'CHECKED_OUT', 'DENIED'],
      default: 'IN_CAMPUS',
    },
    institutionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Institution',
      index: true,
      default: null,
    },
  },
  { timestamps: true }
);

hostelVisitorSchema.index({ institutionId: 1, visitorPass: 1 }, { unique: true });

module.exports = mongoose.model('HostelVisitor', hostelVisitorSchema);
