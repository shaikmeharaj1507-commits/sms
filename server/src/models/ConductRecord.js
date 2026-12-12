const mongoose = require('mongoose');

const conductRecordSchema = new mongoose.Schema(
  {
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Student',
      required: true,
    },
    studentName: { type: String, required: true, trim: true },
    studentEmail: { type: String, default: '', lowercase: true, trim: true },
    parentEmail: { type: String, default: '', lowercase: true, trim: true },
    gradeClass: { type: String, default: '', trim: true },
    section: { type: String, default: '', trim: true },
    house: {
      type: String,
      enum: ['Red House', 'Blue House', 'Green House', 'Yellow House', 'General'],
      default: 'General',
    },
    category: {
      type: String,
      enum: ['MERIT', 'ACHIEVEMENT', 'WARNING', 'DISCIPLINE'],
      required: true,
    },
    points: { type: Number, default: 5 },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '', trim: true },
    recordedByName: { type: String, default: '', trim: true },
    recordedByRole: { type: String, default: 'TEACHER', trim: true },
    recordedByEmail: { type: String, default: '', lowercase: true, trim: true },
    parentAcknowledged: { type: Boolean, default: false },
    parentAcknowledgedAt: { type: Date, default: null },
    parentComment: { type: String, default: '', trim: true },
  },
  { timestamps: true }
);

conductRecordSchema.index({ institutionId: 1, studentId: 1, createdAt: -1 });
conductRecordSchema.index({ institutionId: 1, house: 1, category: 1 });

module.exports = mongoose.model('ConductRecord', conductRecordSchema);
