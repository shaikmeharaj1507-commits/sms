const mongoose = require('mongoose');

const institutionSettingSchema = new mongoose.Schema(
  {
    institutionName: {
      type: String,
      default: 'Delhi Public Academy & Senior Secondary College',
    },
    institutionCode: {
      type: String,
      default: 'DPA-2026',
    },
    affiliation: {
      type: String,
      default: 'CBSE / State University Affiliated (Reg: 2026/ED/8912)',
    },
    principalName: {
      type: String,
      default: 'Dr. Ramesh Sharma, M.Sc, Ph.D',
    },
    contactEmail: {
      type: String,
      default: 'admin@dpa.edu.in',
    },
    contactPhone: {
      type: String,
      default: '+91 (011) 2891-4920',
    },
    address: {
      type: String,
      default: 'Plot 42, Institutional Institutional Area, Knowledge Park II, New Delhi - 110025',
    },
    website: {
      type: String,
      default: 'https://dpa.edu.in',
    },
    academicYear: {
      type: String,
      default: '2026-2027',
    },
    curfewTime: {
      type: String,
      default: '09:30 PM',
    },
    gradingSystem: {
      type: String,
      default: '10-Point GPA Scale (CBSE Standard)',
    },
    shifts: {
      type: String,
      default: 'Morning Shift: 08:00 AM - 02:30 PM',
    },
    currencySymbol: {
      type: String,
      default: '₹',
    },
    attendanceThreshold: {
      type: Number,
      default: 75,
    },
    autoGenerateStudentId: {
      type: Boolean,
      default: true,
    },
    enableEmailNotifications: {
      type: Boolean,
      default: true,
    },
    allowOnlineFeePayments: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('InstitutionSetting', institutionSettingSchema);
