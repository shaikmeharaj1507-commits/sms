const mongoose = require('mongoose');

const sopRuleSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 160 },
    category: { type: String, default: 'General', trim: true, maxlength: 60 },
    description: { type: String, required: true, trim: true, maxlength: 5000 },
    updatedBy: { type: String, default: '' },
    updatedAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const institutionSopSchema = new mongoose.Schema({
  title: { type: String, default: 'School Standard Operating Procedures', trim: true },
  content: { type: String, default: '' },
  rules: { type: [sopRuleSchema], default: [] },
  updatedBy: { type: String, default: '' },
  updatedByRole: { type: String, default: '' },
  institutionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Institution', index: true, default: null },
}, { timestamps: true });
institutionSopSchema.index({ institutionId: 1 }, { unique: true, sparse: true });

module.exports = mongoose.model('InstitutionSop', institutionSopSchema);
