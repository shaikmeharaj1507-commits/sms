const mongoose = require('mongoose');

const leaveRequestSchema = new mongoose.Schema({
  leaveId: {
    type: String,
    required: true,
  },
  applicantName: {
    type: String,
    required: [true, 'Applicant name is required'],
    trim: true,
  },
  applicantEmail: {
    type: String,
    required: [true, 'Applicant email is required'],
    lowercase: true,
    trim: true,
  },
  role: {
    type: String,
    default: 'TEACHER',
  },
  leaveType: {
    type: String,
    required: [true, 'Leave type is required'],
    enum: [
      'Medical Leave',
      'Casual Leave',
      'Duty Leave / Conference',
      'Personal / Family',
      'Maternity / Paternity',
      'Study Leave',
    ],
    default: 'Casual Leave',
  },
  fromDate: {
    type: String,
    required: [true, 'Start date is required'],
  },
  toDate: {
    type: String,
    required: [true, 'End date is required'],
  },
  days: {
    type: Number,
    required: true,
    default: 1,
  },
  reason: {
    type: String,
    required: [true, 'Reason for leave is required'],
    trim: true,
  },
  substitute: {
    type: String,
    default: 'N/A',
    trim: true,
  },
  targetRoles: {
    type: [String],
    default: ['PRINCIPAL', 'INSTITUTION_ADMIN'],
  },
  targetLabel: {
    type: String,
    default: 'Principal & Institution Admin',
    trim: true,
  },
  assignedTeacherEmail: {
    type: String,
    default: '',
    lowercase: true,
    trim: true,
  },
  assignedTeacherEmails: {
    type: [String],
    default: [],
  },
  assignedTeacherName: {
    type: String,
    default: '',
    trim: true,
  },
  assignedWardenEmail: {
    type: String,
    default: '',
    lowercase: true,
    trim: true,
  },
  assignedWardenName: {
    type: String,
    default: '',
    trim: true,
  },
  studentType: {
    type: String,
    default: '',
    trim: true,
  },
  gradeClass: {
    type: String,
    default: '',
    trim: true,
  },
  section: {
    type: String,
    default: '',
    trim: true,
  },
  status: {
    type: String,
    enum: ['PENDING_APPROVAL', 'APPROVED', 'REJECTED', 'CANCELLED'],
    default: 'PENDING_APPROVAL',
  },
  reviewedBy: {
    type: String,
    default: null,
  },
  decisionBy: {
    type: String,
    default: null,
  },
  cancelledBy: {
    type: String,
    default: null,
  },
  reviewedAt: {
    type: Date,
    default: null,
  },
  remarks: {
    type: String,
    default: '',
  },
    institutionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Institution',
      index: true,
      default: null,
    },
}, { timestamps: true });

leaveRequestSchema.index({ institutionId: 1, leaveId: 1 }, { unique: true });

module.exports = mongoose.model('LeaveRequest', leaveRequestSchema);

