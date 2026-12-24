const mongoose = require('mongoose');

const institutionSettingSchema = new mongoose.Schema(
  {
    institutionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Institution',
      unique: true,
      sparse: true,
      index: true,
    },
    institutionName: {
      type: String,
      default: '',
    },
    institutionCode: {
      type: String,
      default: '',
    },
    logo: {
      type: String,
      default: '',
    },
    campusImage: {
      type: String,
      default: '',
    },
    campusImageMeta: {
      fileName: { type: String, default: '' },
      mimeType: { type: String, default: '' },
      sizeBytes: { type: Number, default: 0 },
      width: { type: Number, default: 0 },
      height: { type: Number, default: 0 },
      uploadedAt: { type: Date, default: null },
      uploadedBy: { type: String, default: '' },
    },
    hostelName: { type: String, default: '' },
    enableHostelVisitors: { type: Boolean, default: false },
    hostelVisitorRules: { type: String, default: 'Visitors must register a valid identity document, follow visiting hours, and leave the premises before curfew.' },
    affiliation: {
      type: String,
      default: '',
    },
    gradeRange: {
      type: String,
      enum: ['1-10', '1-5', '5-10'],
      default: '1-10',
    },
    principalName: {
      type: String,
      default: '',
    },
    principalEmail: {
      type: String,
      default: '',
    },
    principalPhone: {
      type: String,
      default: '',
    },
    contactEmail: {
      type: String,
      default: '',
    },
    contactPhone: {
      type: String,
      default: '',
    },
    address: {
      type: String,
      default: '',
    },
    city: {
      type: String,
      default: '',
    },
    state: {
      type: String,
      default: '',
    },
    pincode: {
      type: String,
      default: '',
    },
    establishedYear: {
      type: String,
      default: '',
    },
    about: {
      type: String,
      default: '',
    },
    website: {
      type: String,
      default: '',
    },
    academicYear: {
      type: String,
      default: () => {
        const y = new Date().getFullYear();
        return `${y}-${y + 1}`;
      },
    },
    curfewTime: {
      type: String,
      default: '09:30 PM',
    },
    gradingSystem: {
      type: String,
      default: '',
    },
    shifts: {
      type: String,
      default: '',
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
    receiptFooterNote: {
      type: String,
      default: 'This is a computer-generated institutional receipt valid for all statutory & academic audits.',
    },
    signatureLabel: {
      type: String,
      default: 'Authorized Signatory / Accounts Office',
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('InstitutionSetting', institutionSettingSchema);

