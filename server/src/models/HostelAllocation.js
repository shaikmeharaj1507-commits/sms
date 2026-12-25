const mongoose = require('mongoose');

const hostelAllocationSchema = new mongoose.Schema(
  {
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Student',
    },
    studentName: {
      type: String,
      required: [true, 'Student name is required'],
      trim: true,
    },
    studentRoll: {
      type: String,
      required: [true, 'Student roll number is required'],
      trim: true,
    },
    studentEmail: {
      type: String,
      trim: true,
      lowercase: true,
    },
    studentPhone: {
      type: String,
      default: '',
    },
    gradeClass: {
      type: String,
      default: '',
    },
    section: {
      type: String,
      default: '',
    },
    blockName: {
      type: String,
      required: [true, 'Hostel block is required'],
      trim: true,
    },
    roomNo: {
      type: String,
      required: [true, 'Room number is required'],
      trim: true,
    },
    bedNo: {
      type: String,
      default: '',
      trim: true,
    },
    checkInDate: {
      type: String,
      default: () => new Date().toISOString().split('T')[0],
    },
    guardianName: {
      type: String,
      default: '',
      trim: true,
    },
    guardianPhone: {
      type: String,
      default: '',
    },
    guardianRelation: {
      type: String,
      default: 'Parent / Legal Guardian',
    },
    customFields: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    status: {
      type: String,
      enum: ['ACTIVE_RESIDENT', 'VACATED', 'SUSPENDED'],
      default: 'ACTIVE_RESIDENT',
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

module.exports = mongoose.model('HostelAllocation', hostelAllocationSchema);
