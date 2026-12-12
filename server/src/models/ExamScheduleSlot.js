const mongoose = require('mongoose');

const examScheduleSlotSchema = new mongoose.Schema(
  {
    examId: { type: mongoose.Schema.Types.ObjectId, ref: 'Exam', default: null },
    term: { type: String, required: true, trim: true },
    subject: { type: String, required: true, trim: true },
    gradeClass: { type: String, required: true, trim: true },
    section: { type: String, default: 'All', trim: true },
    examDate: { type: String, required: true, trim: true },
    startTime: { type: String, required: true, trim: true },
    endTime: { type: String, required: true, trim: true },
    room: { type: String, required: true, trim: true },
    seatRange: { type: String, default: '', trim: true },
    invigilatorName: { type: String, default: '', trim: true },
    invigilatorEmail: { type: String, default: '', lowercase: true, trim: true },
    status: {
      type: String,
      enum: ['DRAFT', 'PUBLISHED', 'COMPLETED'],
      default: 'DRAFT',
    },
    createdBy: { type: String, default: '', trim: true },
  },
  { timestamps: true }
);

examScheduleSlotSchema.index({ institutionId: 1, gradeClass: 1, examDate: 1 });

module.exports = mongoose.model('ExamScheduleSlot', examScheduleSlotSchema);
