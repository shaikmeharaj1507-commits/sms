const mongoose = require('mongoose');

const hostelReportSchema = new mongoose.Schema(
  {
    reportId: {
      type: String,
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    reportType: {
      type: String,
      enum: ['FULL_AUDIT', 'OCCUPANCY', 'ATTENDANCE', 'OUTPASS', 'MAINTENANCE'],
      default: 'FULL_AUDIT',
    },
    blockFilter: {
      type: String,
      default: 'ALL',
    },
    generatedBy: {
      type: String,
      default: 'Hostel Warden',
    },
    generatedDate: {
      type: String,
      default: () => new Date().toISOString().split('T')[0],
    },
    summary: {
      totalResidents: { type: Number, default: 0 },
      totalRooms: { type: Number, default: 0 },
      totalBeds: { type: Number, default: 0 },
      occupiedBeds: { type: Number, default: 0 },
      occupancyRate: { type: Number, default: 0 },
      curfewComplianceRate: { type: Number, default: null },
      resolvedComplaints: { type: Number, default: 0 },
      totalComplaints: { type: Number, default: 0 },
      totalOutpasses: { type: Number, default: 0 },
    },
    notes: {
      type: String,
      default: '',
    },
    institutionSnapshot: { type: mongoose.Schema.Types.Mixed, default: {} },
    analyticsSnapshot: { type: mongoose.Schema.Types.Mixed, default: {} },
    institutionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Institution',
      index: true,
      default: null,
    },
  },
  { timestamps: true }
);

hostelReportSchema.index({ institutionId: 1, reportId: 1 }, { unique: true });

module.exports = mongoose.model('HostelReport', hostelReportSchema);

