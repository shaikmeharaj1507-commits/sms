const mongoose = require('mongoose');

const assignmentSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true,
  },
  subject: {
    type: String,
    required: true,
  },
  gradeClass: {
    type: String,
    required: true, // e.g. "Grade 10"
  },
  section: {
    type: String,
    default: 'A',
  },
  deadline: {
    type: String,
    required: true, // format: YYYY-MM-DD
  },
  totalPoints: {
    type: Number,
    default: 100,
  },
  description: {
    type: String,
    default: '',
  },
  teacherName: {
    type: String,
    default: 'Teacher',
  },
  teacherEmail: {
    type: String,
    default: '',
  },
  status: {
    type: String,
    enum: ['Active', 'Upcoming', 'Closed'],
    default: 'Active',
  },
  institutionId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Institution',
  },
}, { timestamps: true });

module.exports = mongoose.model('Assignment', assignmentSchema);

