const mongoose = require('mongoose');

const examSchema = new mongoose.Schema({
  term: {
    type: String,
    required: true,
    trim: true,
  },
  subject: {
    type: String,
    required: true,
    trim: true,
  },
  gradeClass: {
    type: String,
    required: true,
    trim: true,
  },
  date: {
    type: String,
    required: true,
  },
  room: {
    type: String,
    default: '',
  },
  totalMarks: {
    type: Number,
    default: 100,
  },
  status: {
    type: String,
    enum: ['Scheduled', 'In-Progress', 'Completed'],
    default: 'Scheduled',
  },
    institutionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Institution',
      index: true,
      default: null,
    },
}, { timestamps: true });

module.exports = mongoose.model('Exam', examSchema);
