const mongoose = require('mongoose');

const departmentSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    unique: true,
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
}, { timestamps: true });

module.exports = mongoose.model('Department', departmentSchema);
