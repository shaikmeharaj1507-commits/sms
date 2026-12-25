const mongoose = require('mongoose');

const subjectMarkSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    marks: { type: Number, default: 0, min: 0 },
    maxMarks: { type: Number, default: 100, min: 1 },
  },
  { _id: false }
);

const officialReportCardSchema = new mongoose.Schema(
  {
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Student',
      required: true,
      index: true,
    },
    studentName: { type: String, required: true, trim: true },
    studentEmail: { type: String, default: '', lowercase: true, trim: true },
    rollNo: { type: String, default: '', trim: true },
    gradeClass: { type: String, default: '', trim: true },
    section: { type: String, default: '', trim: true },
    examTerm: { type: String, default: 'Official Report Card', trim: true },
    subjects: { type: [subjectMarkSchema], default: [] },
    totalMarks: { type: Number, default: 0 },
    maxTotalMarks: { type: Number, default: 0 },
    percentage: { type: Number, default: 0 },
    grade: { type: String, default: '—' },
    adminReview: { type: String, default: '', trim: true },
    reviewedBy: { type: String, default: '', trim: true },
    reviewedAt: { type: Date, default: null },
    confirmed: { type: Boolean, default: false },
    institutionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Institution',
      index: true,
      default: null,
    },
  },
  { timestamps: true }
);

officialReportCardSchema.index({ institutionId: 1, studentId: 1 }, { unique: true, sparse: true });

module.exports = mongoose.model('OfficialReportCard', officialReportCardSchema);
