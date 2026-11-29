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
  phone: {
    type: String,
    default: '',
  },
  attendancePercent: {
    type: Number,
    default: 100.0,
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
    default: 'Route 4 — City Center to Main Campus',
  },
  busNumber: {
    type: String,
    default: 'DL-01-AB-1042',
  },
  busStop: {
    type: String,
    default: '',
  },
  hostelBlock: {
    type: String,
    default: 'Tagore Boys Hostel (Block A)',
  },
  hostelRoom: {
    type: String,
    default: 'Room 204',
  },
  institutionId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Institution',
  },
}, { timestamps: true });

module.exports = mongoose.model('Student', studentSchema);
