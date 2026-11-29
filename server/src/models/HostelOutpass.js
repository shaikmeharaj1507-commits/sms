const mongoose = require('mongoose');

const hostelOutpassSchema = new mongoose.Schema(
  {
    passNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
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
    roomNo: {
      type: String,
      default: 'Room 204',
      trim: true,
    },
    blockName: {
      type: String,
      default: 'Tagore Boys Hostel (Block A)',
      trim: true,
    },
    outpassType: {
      type: String,
      enum: ['DAY_OUT', 'NIGHT_OUT', 'HOME_VISIT', 'EMERGENCY_LEAVE'],
      default: 'DAY_OUT',
    },
    departureDate: {
      type: String,
      required: true,
    },
    departureTime: {
      type: String,
      default: '04:00 PM',
    },
    expectedReturnDate: {
      type: String,
      required: true,
    },
    expectedReturnTime: {
      type: String,
      default: '08:30 PM',
    },
    actualReturnDate: {
      type: String,
      default: '',
    },
    actualReturnTime: {
      type: String,
      default: '',
    },
    reason: {
      type: String,
      required: [true, 'Reason for outpass is required'],
      trim: true,
    },
    guardianContact: {
      type: String,
      default: '+91 98765 43210',
    },
    status: {
      type: String,
      enum: ['PENDING', 'APPROVED', 'REJECTED', 'RETURNED', 'OVERSTAYED'],
      default: 'PENDING',
    },
    approvedBy: {
      type: String,
      default: 'Hostel Warden',
    },
    remarks: {
      type: String,
      default: '',
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('HostelOutpass', hostelOutpassSchema);
