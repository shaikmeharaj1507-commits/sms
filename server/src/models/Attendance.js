const mongoose = require('mongoose');

const attendanceSchema = new mongoose.Schema({
  studentId: {
    type: String,
    required: true,
  },
  studentName: {
    type: String,
    required: true,
  },
  studentEmail: {
    type: String,
    required: true,
  },
  rollNo: {
    type: String,
    default: '',
  },
  gradeClass: {
    type: String,
    required: true,
  },
  section: {
    type: String,
    default: 'A',
  },
  date: {
    type: String,
    required: true, // format: YYYY-MM-DD
  },
  status: {
    type: String,
    enum: ['Present', 'Absent', 'Late'],
    default: 'Present',
  },
  markedBy: {
    type: String,
    default: 'Teacher',
  },
  remarks: {
    type: String,
    default: '',
  },
  institutionId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Institution',
  },
}, { timestamps: true });

// Prevent duplicate attendance entry for same student on same date
attendanceSchema.index({ institutionId: 1, studentEmail: 1, date: 1 }, { unique: true });

module.exports = mongoose.model('Attendance', attendanceSchema);

