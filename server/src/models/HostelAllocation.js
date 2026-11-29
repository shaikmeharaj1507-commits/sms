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
      default: '+91 98765 43210',
    },
    gradeClass: {
      type: String,
      default: 'Grade 11',
    },
    section: {
      type: String,
      default: 'A',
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
      default: 'Bed 1',
      trim: true,
    },
    checkInDate: {
      type: String,
      default: () => new Date().toISOString().split('T')[0],
    },
    guardianName: {
      type: String,
      default: 'Guardian',
      trim: true,
    },
    guardianPhone: {
      type: String,
      default: '+91 98765 00000',
    },
    guardianRelation: {
      type: String,
      default: 'Parent / Legal Guardian',
    },
    status: {
      type: String,
      enum: ['ACTIVE_RESIDENT', 'VACATED', 'SUSPENDED'],
      default: 'ACTIVE_RESIDENT',
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('HostelAllocation', hostelAllocationSchema);
