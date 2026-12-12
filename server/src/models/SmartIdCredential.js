const mongoose = require('mongoose');

const smartIdCredentialSchema = new mongoose.Schema(
  {
    ownerType: {
      type: String,
      enum: ['STUDENT', 'STAFF'],
      required: true,
    },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', default: null },
    teacherId: { type: mongoose.Schema.Types.ObjectId, ref: 'Teacher', default: null },
    holderName: { type: String, required: true, trim: true },
    holderEmail: { type: String, required: true, lowercase: true, trim: true },
    holderRole: { type: String, default: 'STUDENT', trim: true },
    cardCode: { type: String, required: true, trim: true },
    gradeOrDesignation: { type: String, default: '', trim: true },
    bloodGroup: { type: String, default: '', trim: true },
    emergencyPhone: { type: String, default: '', trim: true },
    tokenSecretVersion: { type: Number, default: 1 },
    status: {
      type: String,
      enum: ['ACTIVE', 'REVOKED'],
      default: 'ACTIVE',
    },
    issuedAt: { type: Date, default: Date.now },
    issuedBy: { type: String, default: 'Institution System', trim: true },
    lastScannedAt: { type: Date, default: null },
    lastScannedBy: { type: String, default: '', trim: true },
    lastScanContext: { type: String, default: '', trim: true },
  },
  { timestamps: true }
);

smartIdCredentialSchema.index({ institutionId: 1, cardCode: 1 }, { unique: true });
smartIdCredentialSchema.index({ institutionId: 1, holderEmail: 1 });

module.exports = mongoose.model('SmartIdCredential', smartIdCredentialSchema);
