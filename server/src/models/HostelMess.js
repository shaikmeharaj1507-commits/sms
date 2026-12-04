const mongoose = require('mongoose');

const messDaySchema = new mongoose.Schema({
  day: { type: String, required: true },
  breakfast: { type: String, default: '' },
  lunch: { type: String, default: '' },
  snacks: { type: String, default: '' },
  dinner: { type: String, default: '' },
  specialDiet: { type: String, default: '' },
});

const hostelMessSchema = new mongoose.Schema(
  {
    weekLabel: {
      type: String,
      default: '',
    },
    schedule: [messDaySchema],
    timings: {
      breakfast: { type: String, default: '' },
      lunch: { type: String, default: '' },
      snacks: { type: String, default: '' },
      dinner: { type: String, default: '' },
    },
    specialNotices: {
      type: [String],
      default: [],
    },
    institutionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Institution',
      index: true,
      default: null,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('HostelMess', hostelMessSchema);
