const mongoose = require('mongoose');

const teacherSubstitutionSchema = new mongoose.Schema(
  {
    date: { type: String, required: true, trim: true }, // YYYY-MM-DD
    dayOfWeek: { type: String, required: true, trim: true }, // Monday..Saturday
    period: { type: String, required: true, trim: true }, // e.g., Period 2 / 10:00 AM
    timeSlot: { type: String, default: '', trim: true },
    gradeClass: { type: String, required: true, trim: true },
    section: { type: String, required: true, trim: true },
    subject: { type: String, required: true, trim: true },
    leaveRequestId: { type: mongoose.Schema.Types.ObjectId, ref: 'LeaveRequest', default: null },
    absentTeacherId: { type: mongoose.Schema.Types.ObjectId, ref: 'Teacher', default: null },
    absentTeacherName: { type: String, required: true, trim: true },
    absentTeacherEmail: { type: String, required: true, lowercase: true, trim: true },
    substituteTeacherId: { type: mongoose.Schema.Types.ObjectId, ref: 'Teacher', default: null },
    substituteTeacherName: { type: String, required: true, trim: true },
    substituteTeacherEmail: { type: String, required: true, lowercase: true, trim: true },
    status: {
      type: String,
      enum: ['ASSIGNED', 'ACKNOWLEDGED', 'COMPLETED', 'CANCELLED'],
      default: 'ASSIGNED',
    },
    notes: { type: String, default: '', trim: true },
    assignedBy: { type: String, default: '', trim: true },
  },
  { timestamps: true }
);

teacherSubstitutionSchema.index({ institutionId: 1, date: -1, status: 1 });
teacherSubstitutionSchema.index({ institutionId: 1, substituteTeacherEmail: 1, date: 1 });

module.exports = mongoose.model('TeacherSubstitution', teacherSubstitutionSchema);
