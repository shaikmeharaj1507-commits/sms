const mongoose = require('mongoose');

const admissionSchema = new mongoose.Schema({
  applicationId: {
    type: String,
    required: true,
  },
  applicantName: {
    type: String,
    required: true,
    trim: true,
  },
  dob: {
    type: String,
    default: '',
  },
  gender: {
    type: String,
    default: 'Male',
  },
  applyingFor: {
    type: String,
    required: true,
  },
  previousSchool: {
    type: String,
    required: true,
  },
  previousMarks: {
    type: String,
    default: '',
  },
  entranceScore: {
    type: String,
    default: 'Pending',
  },
  parentName: {
    type: String,
    required: true,
  },
  parentEmail: {
    type: String,
    required: true,
  },
  parentPhone: {
    type: String,
    required: true,
  },
  address: {
    type: String,
    default: '',
  },
  appliedDate: {
    type: String,
    default: () => new Date().toISOString().split('T')[0],
  },
  status: {
    type: String,
    enum: ['UNDER_REVIEW', 'INTERVIEW_SCHEDULED', 'OFFER_ACCEPTED', 'REJECTED'],
    default: 'UNDER_REVIEW',
  },
  interviewDate: {
    type: String,
    default: '',
  },
  interviewTime: {
    type: String,
    default: '',
  },
  interviewMode: {
    type: String,
    default: '',
  },
  interviewNotes: {
    type: String,
    default: '',
  },
  enrolledStudentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Student',
    default: null,
  },
    institutionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Institution',
      index: true,
      default: null,
    },
}, { timestamps: true });

admissionSchema.index({ institutionId: 1, applicationId: 1 }, { unique: true });

module.exports = mongoose.model('Admission', admissionSchema);
