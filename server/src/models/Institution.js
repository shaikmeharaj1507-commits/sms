const mongoose = require('mongoose');

const institutionSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Institution name is required'],
    trim: true,
  },
  code: {
    type: String,
    required: [true, 'Institution code is required'],
    unique: true,
    uppercase: true,
    trim: true,
  },
  type: {
    type: String,
    enum: ['SCHOOL', 'COLLEGE'],
    default: 'SCHOOL',
  },
  address: { type: String, default: '' },
  phone: { type: String, default: '' },
  email: { type: String, default: '' },
  website: { type: String, default: '' },
  affiliation: { type: String, default: '' },
  logo: { type: String, default: '' },
  isActive: {
    type: Boolean,
    default: true,
  },
  suspendedReason: {
    type: String,
    default: '',
  },
}, { timestamps: true });

module.exports = mongoose.model('Institution', institutionSchema);
