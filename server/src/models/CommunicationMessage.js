const mongoose = require('mongoose');

const communicationMessageSchema = new mongoose.Schema({
  studentEmail: {
    type: String,
    required: [true, 'Student email reference is required'],
    lowercase: true,
    trim: true,
  },
  studentName: {
    type: String,
    required: [true, 'Student name is required'],
    trim: true,
  },
  gradeClass: {
    type: String,
    default: '',
  },
  section: {
    type: String,
    default: '',
  },
  teacherEmail: {
    type: String,
    required: [true, 'Teacher email is required'],
    lowercase: true,
    trim: true,
  },
  teacherName: {
    type: String,
    required: [true, 'Teacher name is required'],
    trim: true,
  },
  parentEmail: {
    type: String,
    lowercase: true,
    trim: true,
  },
  parentName: {
    type: String,
    trim: true,
  },
  senderRole: {
    type: String,
    enum: ['TEACHER', 'PARENT', 'PRINCIPAL', 'INSTITUTION_ADMIN'],
    required: true,
  },
  senderName: {
    type: String,
    required: true,
    trim: true,
  },
  senderEmail: {
    type: String,
    required: true,
    lowercase: true,
    trim: true,
  },
  message: {
    type: String,
    required: [true, 'Message content is required'],
    trim: true,
  },
  category: {
    type: String,
    default: 'Academic Progress Report',
    trim: true,
  },
  subject: {
    type: String,
    default: 'General Academics',
    trim: true,
  },
  isRead: {
    type: Boolean,
    default: false,
  },
    institutionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Institution',
      index: true,
      default: null,
    },
}, { timestamps: true });

// Index for fast conversation retrieval by studentEmail
communicationMessageSchema.index({ studentEmail: 1, createdAt: 1 });
communicationMessageSchema.index({ teacherEmail: 1, studentEmail: 1 });

module.exports = mongoose.model('CommunicationMessage', communicationMessageSchema);
