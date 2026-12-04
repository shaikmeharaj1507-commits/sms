const mongoose = require('mongoose');

const currentAcademicYear = () => {
  const y = new Date().getFullYear();
  return `${y}-${y + 1}`;
};

const teacherAllocationSchema = new mongoose.Schema({
  teacherId: {
    type: String,
    required: [true, 'Teacher ID is required'],
    trim: true,
  },
  teacherName: {
    type: String,
    required: [true, 'Teacher Name is required'],
    trim: true,
  },
  teacherEmail: {
    type: String,
    required: [true, 'Teacher Email is required'],
    lowercase: true,
    trim: true,
  },
  institutionId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Institution',
    index: true,
  },
  department: {
    type: String,
    default: 'General Academics',
    trim: true,
  },
  className: {
    type: String,
    required: [true, 'Class name is required'],
    trim: true,
  },
  section: {
    type: String,
    required: [true, 'Section is required'],
    trim: true,
  },
  subject: {
    type: String,
    required: [true, 'Subject is required'],
    trim: true,
  },
  academicYear: {
    type: String,
    default: currentAcademicYear,
    trim: true,
  },
  roomNumber: {
    type: String,
    default: '',
    trim: true,
  },
  semester: {
    type: String,
    default: 'Semester 1',
    trim: true,
  },
  periodsPerWeek: {
    type: Number,
    default: 5,
  },
  notes: {
    type: String,
    default: '',
    trim: true,
  },
  status: {
    type: String,
    enum: ['Active', 'Archived'],
    default: 'Active',
  },
  allocatedAt: {
    type: Date,
    default: Date.now,
  },
  institutionId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Institution',
    index: true,
    default: null,
  },
}, { timestamps: true });

// Prevent multiple teachers from being allocated to the exact same class, section, subject in the same academic year when active
teacherAllocationSchema.index(
  { institutionId: 1, className: 1, section: 1, subject: 1, academicYear: 1, status: 1 },
  { unique: true }
);

module.exports = mongoose.model('TeacherAllocation', teacherAllocationSchema);

