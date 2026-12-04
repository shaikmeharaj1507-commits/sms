const mongoose = require('mongoose');

const academicClassSchema = new mongoose.Schema({
  grade: {
    type: String,
    required: true,
    trim: true,
  },
  section: {
    type: String,
    required: true,
    trim: true,
  },
  room: {
    type: String,
    default: 'General Classroom',
  },
  classTeacher: {
    type: String,
    default: 'Unassigned',
  },
  capacity: {
    type: Number,
    default: 40,
  },
    institutionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Institution',
      index: true,
      default: null,
    },
}, { timestamps: true });

module.exports = mongoose.model('AcademicClass', academicClassSchema);
