const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Name is required'],
    trim: true,
  },
  email: {
    type: String,
    required: [true, 'Email is required'],
    unique: true,
    lowercase: true,
    trim: true,
  },
  password: {
    type: String,
    required: [true, 'Password is required'],
    minlength: 6,
    select: false,
  },
  role: {
    type: String,
    enum: [
      'SUPER_ADMIN',
      'INSTITUTION_ADMIN',
      'PRINCIPAL',
      'TEACHER',
      'STUDENT',
      'PARENT',
      'ACCOUNTANT',
      'LIBRARIAN',
      'WARDEN',
      'TRANSPORT_MANAGER',
      'EXAM_CONTROLLER',
      'RECEPTIONIST',
      'NURSE',
      'SECURITY',
    ],
    default: 'STUDENT',
  },
  institutionId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Institution',
    index: true,
    default: null,
  },
  phone: {
    type: String,
    trim: true,
  },
  linkedStudentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Student',
    default: null,
  },
  linkedStudentEmail: {
    type: String,
    lowercase: true,
    trim: true,
    default: '',
  },
  parentApproved: {
    type: Boolean,
    default: true,
  },
  parentApprovalStatus: {
    type: String,
    enum: ['PENDING', 'APPROVED', 'REJECTED'],
    default: 'APPROVED',
  },
  parentApprovalRemark: {
    type: String,
    default: '',
  },
  parentReviewedBy: {
    type: String,
    default: '',
  },
  parentReviewedAt: {
    type: Date,
    default: null,
  },
  accountApprovalStatus: {
    type: String,
    enum: ['PENDING', 'APPROVED', 'REJECTED'],
    default: 'APPROVED',
    index: true,
  },
  accountApprovalRemark: {
    type: String,
    default: '',
  },
  accountReviewedBy: {
    type: String,
    default: '',
  },
  accountReviewedAt: {
    type: Date,
    default: null,
  },
  avatar: {
    type: String,
  },
  isActive: {
    type: Boolean,
    default: true,
  },
  resetPasswordToken: String,
  resetPasswordExpires: Date,
}, { timestamps: true });

// Password Hash Pre-Save Hook
userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

// Compare password method
userSchema.methods.matchPassword = async function (enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

module.exports = mongoose.model('User', userSchema);
