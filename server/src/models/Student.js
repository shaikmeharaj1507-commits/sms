const mongoose = require('mongoose');

const studentSchema = new mongoose.Schema({
  studentId: {
    type: String,
    required: true,
    unique: true,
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
    unique: true,
    lowercase: true,
    trim: true,
  },
  rollNo: {
    type: String,
    default: '1001',
  },
  gradeClass: {
    type: String,
    default: 'Grade 10',
  },
  section: {
    type: String,
    default: 'A',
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
    enum: ['Day Scholar', 'Hostel'],
    default: 'Day Scholar',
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
  institutionId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Institution',
  },
}, { timestamps: true });

module.exports = mongoose.model('Student', studentSchema);
