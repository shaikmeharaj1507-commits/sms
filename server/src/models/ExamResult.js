const mongoose = require('mongoose');

const examResultSchema = new mongoose.Schema({
  examTerm: {
    type: String,
    required: true,
    default: '',
  },
  rollNo: {
    type: String,
    required: true,
    trim: true,
  },
  studentName: {
    type: String,
    required: true,
    trim: true,
  },
  studentEmail: {
    type: String,
    default: '',
    lowercase: true,
  },
  gradeClass: {
    type: String,
    required: true,
    default: '',
  },
  section: { type: String, default: '' },
  marks: {
    math: { type: Number, default: 0 },
    science: { type: Number, default: 0 },
    english: { type: Number, default: 0 },
    social: { type: Number, default: 0 },
    cs: { type: Number, default: 0 },
  },
  total: {
    type: Number,
    default: 0,
  },
  max: {
    type: Number,
    default: 500,
  },
  percentage: {
    type: Number,
    default: 0,
  },
  grade: {
    type: String,
    default: 'A',
  },
  status: {
    type: String,
    default: 'Passed',
  },
    institutionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Institution',
      index: true,
      default: null,
    },
}, { timestamps: true });

module.exports = mongoose.model('ExamResult', examResultSchema);
