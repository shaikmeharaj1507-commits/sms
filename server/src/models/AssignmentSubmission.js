const mongoose = require('mongoose');

const assignmentSubmissionSchema = new mongoose.Schema({
  assignmentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Assignment',
    required: true,
  },
  studentId: {
    type: String,
    default: '',
  },
  studentName: {
    type: String,
    required: true,
  },
  studentEmail: {
    type: String,
    required: true,
    lowercase: true,
    trim: true,
  },
  rollNo: {
    type: String,
    default: '',
  },
  fileName: {
    type: String,
    default: 'Student_Submission.pdf',
  },
  notes: {
    type: String,
    default: '',
  },
  score: {
    type: Number,
    default: null,
  },
  maxScore: {
    type: Number,
    default: 100,
  },
  status: {
    type: String,
    enum: ['PENDING_REVIEW', 'GRADED'],
    default: 'PENDING_REVIEW',
  },
  feedback: {
    type: String,
    default: '',
  },
  submittedAt: {
    type: String,
    default: () => new Date().toLocaleString(),
  },
    institutionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Institution',
      index: true,
      default: null,
    },
}, { timestamps: true });

assignmentSubmissionSchema.index({ institutionId: 1, assignmentId: 1, studentEmail: 1 }, { unique: true });

module.exports = mongoose.model('AssignmentSubmission', assignmentSubmissionSchema);
