const mongoose = require('mongoose');

const institutionSopSchema = new mongoose.Schema({
  title: { type: String, default: 'School Standard Operating Procedures', trim: true },
  content: { type: String, default: '' },
  updatedBy: { type: String, default: '' },
  updatedByRole: { type: String, default: '' },
  institutionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Institution', index: true, default: null },
}, { timestamps: true });
institutionSopSchema.index({ institutionId: 1 }, { unique: true, sparse: true });

module.exports = mongoose.model('InstitutionSop', institutionSopSchema);
