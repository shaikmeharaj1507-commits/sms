const mongoose = require('mongoose');

const gatePassLogSchema = new mongoose.Schema(
  {
    entryType: {
      type: String,
      enum: ['STUDENT_EXIT', 'STUDENT_RETURN', 'VISITOR_GATE', 'VEHICLE_GATE'],
      required: true,
    },
    referenceCode: { type: String, default: '', trim: true },
    referenceModel: { type: String, default: '', trim: true },
    referenceId: { type: mongoose.Schema.Types.ObjectId, default: null },
    personName: { type: String, required: true, trim: true },
    gradeOrRole: { type: String, default: '', trim: true },
    verificationStatus: {
      type: String,
      enum: ['VERIFIED', 'DENIED'],
      default: 'VERIFIED',
    },
    notes: { type: String, default: '', trim: true },
    verifiedAt: { type: Date, default: Date.now },
    verifiedBy: { type: String, default: '', trim: true },
  },
  { timestamps: true }
);

gatePassLogSchema.index({ institutionId: 1, verifiedAt: -1 });

module.exports = mongoose.model('GatePassLog', gatePassLogSchema);
