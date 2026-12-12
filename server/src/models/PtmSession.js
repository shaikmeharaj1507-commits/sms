const mongoose = require('mongoose');

const ptmSessionSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    date: { type: String, required: true, trim: true }, // YYYY-MM-DD
    mode: {
      type: String,
      enum: ['IN_PERSON', 'ONLINE', 'HYBRID'],
      default: 'IN_PERSON',
    },
    gradeClass: { type: String, default: 'All', trim: true },
    section: { type: String, default: 'All', trim: true },
    slotDurationMinutes: { type: Number, default: 15, min: 5, max: 60 },
    venueOrLink: { type: String, default: 'Campus Main Hall', trim: true },
    status: {
      type: String,
      enum: ['OPEN', 'CLOSED'],
      default: 'OPEN',
    },
    createdByName: { type: String, default: '', trim: true },
    createdByEmail: { type: String, default: '', lowercase: true, trim: true },
  },
  { timestamps: true }
);

ptmSessionSchema.index({ institutionId: 1, date: -1, status: 1 });

module.exports = mongoose.model('PtmSession', ptmSessionSchema);
