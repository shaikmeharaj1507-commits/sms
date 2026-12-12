const mongoose = require('mongoose');

const ptmSlotSchema = new mongoose.Schema(
  {
    sessionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'PtmSession',
      required: true,
    },
    teacherId: { type: mongoose.Schema.Types.ObjectId, ref: 'Teacher', default: null },
    teacherName: { type: String, required: true, trim: true },
    teacherEmail: { type: String, required: true, lowercase: true, trim: true },
    date: { type: String, required: true, trim: true },
    startTime: { type: String, required: true, trim: true },
    endTime: { type: String, required: true, trim: true },
    mode: {
      type: String,
      enum: ['IN_PERSON', 'ONLINE', 'HYBRID'],
      default: 'IN_PERSON',
    },
    venueOrLink: { type: String, default: '', trim: true },
    gradeClass: { type: String, default: 'All', trim: true },
    section: { type: String, default: 'All', trim: true },
    status: {
      type: String,
      enum: ['AVAILABLE', 'BOOKED', 'COMPLETED', 'CANCELLED'],
      default: 'AVAILABLE',
    },
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', default: null },
    studentName: { type: String, default: '', trim: true },
    parentUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    parentName: { type: String, default: '', trim: true },
    parentEmail: { type: String, default: '', lowercase: true, trim: true },
    agendaNotes: { type: String, default: '', trim: true },
    meetingOutcomeNotes: { type: String, default: '', trim: true },
    bookedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

ptmSlotSchema.index({ institutionId: 1, date: 1, teacherEmail: 1, startTime: 1 });
ptmSlotSchema.index({ institutionId: 1, parentEmail: 1, status: 1 });

module.exports = mongoose.model('PtmSlot', ptmSlotSchema);
