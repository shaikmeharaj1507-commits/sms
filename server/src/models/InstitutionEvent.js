const mongoose = require('mongoose');

const institutionEventSchema = new mongoose.Schema(
  {
    institutionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Institution',
      default: null,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      default: '',
    },
    category: {
      type: String,
      enum: ['Academic', 'Examination', 'Holiday', 'Sports', 'Cultural', 'Meeting', 'Orientation'],
      default: 'Academic',
    },
    startDate: {
      type: String,
      required: true,
    },
    endDate: {
      type: String,
      default: '',
    },
    targetAudience: {
      type: String,
      enum: ['ALL', 'STUDENTS', 'FACULTY', 'PARENTS'],
      default: 'ALL',
    },
    location: {
      type: String,
      default: 'Main Campus',
    },
    isHoliday: {
      type: Boolean,
      default: false,
    },
    organizer: {
      type: String,
      default: 'Administration',
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('InstitutionEvent', institutionEventSchema);
