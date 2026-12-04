const mongoose = require('mongoose');

const studentSchema = new mongoose.Schema({
  studentId: {
    type: String,
    required: true,
    trim: true,
  },
  name: {
    type: String,
    required: true,
    trim: true,
  },
  email: {
    type: String,
    required: true,
    lowercase: true,
    trim: true,
  },
  rollNo: {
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
  parentName: {
    type: String,
    default: 'Not specified',
  },
  parentEmail: {
    type: String,
    lowercase: true,
    trim: true,
    default: '',
  },
  parentUserId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null,
  },
  phone: {
    type: String,
    default: '',
  },
  attendancePercent: {
    type: Number,
    default: null,
  },
  status: {
    type: String,
    enum: ['Active', 'Warning', 'Inactive'],
    default: 'Active',
  },
  address: {
    type: String,
    default: '',
  },
  studentType: {
    type: String,
    enum: ['', 'Day Scholar', 'Hostel'],
    default: '',
  },
  busRoute: {
    type: String,
    default: '',
  },
  busNumber: {
    type: String,
    default: '',
  },
  busStop: {
    type: String,
    default: '',
  },
  hostelBlock: {
    type: String,
    default: '',
  },
  hostelRoom: {
    type: String,
    default: '',
  },
  hostelBedNo: {
    type: String,
    default: '',
  },
  institutionId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Institution',
  },
}, { timestamps: true });

studentSchema.index({ institutionId: 1, studentId: 1 }, { unique: true });
studentSchema.index({ institutionId: 1, email: 1 }, { unique: true });

module.exports = mongoose.model('Student', studentSchema);
