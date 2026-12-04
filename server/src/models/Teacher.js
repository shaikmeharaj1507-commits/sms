const mongoose = require('mongoose');

const teacherSchema = new mongoose.Schema({
  teacherId: {
    type: String,
    required: true,
  },
  name: {
    type: String,
    required: true,
  },
  email: {
    type: String,
    required: true,
  },
  department: {
    type: String,
    required: true,
  },
  phone: {
    type: String,
    required: true,
  },
  designation: {
    type: String,
    default: 'Faculty',
  },
  assignedClasses: [{
    type: String,
  }],
  status: {
    type: String,
    enum: ['Active', 'On-Leave', 'Resigned'],
    default: 'Active',
  },
  institutionId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Institution',
  },
}, { timestamps: true });

teacherSchema.index({ institutionId: 1, teacherId: 1 }, { unique: true });
teacherSchema.index({ institutionId: 1, email: 1 }, { unique: true });

module.exports = mongoose.model('Teacher', teacherSchema);
