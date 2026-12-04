const mongoose = require('mongoose');

const departmentSchema = new mongoose.Schema({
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
  hodName: {
    type: String,
    default: 'To be appointed',
  },
  email: {
    type: String,
    default: '',
  },
  coursesCount: {
    type: Number,
    default: 0,
  },
  totalFaculty: {
    type: Number,
    default: 0,
  },
    institutionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Institution',
      index: true,
      default: null,
    },
}, { timestamps: true });

departmentSchema.index({ institutionId: 1, name: 1 }, { unique: true });

module.exports = mongoose.model('Department', departmentSchema);
