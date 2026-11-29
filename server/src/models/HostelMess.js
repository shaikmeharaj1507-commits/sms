const mongoose = require('mongoose');

const messDaySchema = new mongoose.Schema({
  day: { type: String, required: true },
  breakfast: { type: String, default: 'Idli, Sambar, Chutney, Tea / Milk' },
  lunch: { type: String, default: 'Dal Tadka, Steamed Rice, Paneer Butter Masala, Roti, Salad' },
  snacks: { type: String, default: 'Samosa, Tea / Coffee' },
  dinner: { type: String, default: 'Jeera Rice, Chana Masala, Chapati, Kheer' },
  specialDiet: { type: String, default: 'Boiled Eggs / Fresh Fruit' },
});

const hostelMessSchema = new mongoose.Schema(
  {
    weekLabel: {
      type: String,
      default: 'Current Academic Term Weekly Schedule',
    },
    schedule: [messDaySchema],
    timings: {
      breakfast: { type: String, default: '07:30 AM - 09:00 AM' },
      lunch: { type: String, default: '12:30 PM - 02:30 PM' },
      snacks: { type: String, default: '05:00 PM - 06:00 PM' },
      dinner: { type: String, default: '08:00 PM - 09:30 PM' },
    },
    specialNotices: {
      type: [String],
      default: ['Sunday Special Dinner: Festive Thali & Dessert at 08:00 PM.'],
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('HostelMess', hostelMessSchema);
