const mongoose = require('mongoose');

const refreshSessionSchema = new mongoose.Schema({
  sessionId: { type: String, required: true, unique: true, index: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  institutionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Institution', default: null, index: true },
  refreshTokenHash: { type: String, required: true, select: false },
  previousRefreshTokenHash: { type: String, default: null, select: false },
  rotatedAt: { type: Date, default: null },
  rememberSession: { type: Boolean, default: true },
  expiresAt: { type: Date, required: true, expires: 0 },
  revokedAt: { type: Date, default: null },
}, { timestamps: true });

refreshSessionSchema.index({ userId: 1, revokedAt: 1, expiresAt: 1 });

module.exports = mongoose.model('RefreshSession', refreshSessionSchema);
