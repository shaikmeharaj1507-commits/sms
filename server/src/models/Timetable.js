const mongoose = require('mongoose');

const timetableSchema = new mongoose.Schema({
  day: {
    type: String,
    enum: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
    required: true,
  },
  timeSlot: {
    type: String,
    required: true, // e.g. "09:00 - 09:45 AM"
  },
  periodNumber: {
    type: Number,
    default: 1,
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
  room: {
    type: String,
    default: 'Room 101',
  },
  teacherName: {
    type: String,
    default: 'Faculty',
  },
  teacherEmail: {
    type: String,
    default: '',
  },
  institutionId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Institution',
  },
}, { timestamps: true });

module.exports = mongoose.model('Timetable', timetableSchema);

