const mongoose = require('mongoose');

const studentHealthProfileSchema = new mongoose.Schema(
  {
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true, index: true },
    studentName: { type: String, required: true, trim: true },
    studentEmail: { type: String, default: '', lowercase: true, trim: true },
    gradeClass: { type: String, default: '', trim: true },
    section: { type: String, default: '', trim: true },
    bloodGroup: { type: String, default: 'Unknown', trim: true },
    allergies: { type: [String], default: [] },
    chronicConditions: { type: String, default: '', trim: true },
    emergencyContactName: { type: String, default: '', trim: true },
    emergencyContactPhone: { type: String, default: '', trim: true },
    vaccinationNotes: { type: String, default: '', trim: true },
    updatedBy: { type: String, default: '', trim: true },
    institutionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Institution',
      index: true,
      default: null,
    },
  },
  { timestamps: true }
);

studentHealthProfileSchema.index({ institutionId: 1, studentId: 1 }, { unique: true });

module.exports = mongoose.model('StudentHealthProfile', studentHealthProfileSchema);
