const mongoose = require('mongoose');

const subjectSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
  },
  code: {
    type: String,
    required: true,
    uppercase: true,
    trim: true,
  },
  department: {
    type: String,
    required: true,
    trim: true,
  },
  credits: {
    type: Number,
    default: 4,
  },
  hoursPerWeek: {
    type: Number,
    default: 4,
  },
  faculty: {
    type: String,
    default: 'Assigned Faculty',
  },
  grade: {
    type: String,
    default: '',
  },
  type: {
    type: String,
    enum: ['Core', 'Elective', 'Lab', 'Lab / Practical'],
    default: 'Core',
  },
    institutionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Institution',
      index: true,
      default: null,
    },
}, { timestamps: true });

module.exports = mongoose.model('Subject', subjectSchema);
