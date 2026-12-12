const mongoose = require('mongoose');

const resultPublicationBatchSchema = new mongoose.Schema(
  {
    term: { type: String, required: true, trim: true },
    gradeClass: { type: String, required: true, trim: true },
    section: { type: String, default: 'All', trim: true },
    moderationStatus: {
      type: String,
      enum: ['OPEN', 'LOCKED', 'PUBLISHED'],
      default: 'OPEN',
    },
    remarks: { type: String, default: '', trim: true },
    publishedAt: { type: Date, default: null },
    publishedBy: { type: String, default: '', trim: true },
  },
  { timestamps: true }
);

resultPublicationBatchSchema.index({ institutionId: 1, term: 1, gradeClass: 1, section: 1 });

module.exports = mongoose.model('ResultPublicationBatch', resultPublicationBatchSchema);
