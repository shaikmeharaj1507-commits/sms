const mongoose = require('mongoose');

const vaultDocumentSchema = new mongoose.Schema({
  docId: {
    type: String,
    required: true,
  },
  docName: {
    type: String,
    required: true,
    trim: true,
  },
  category: {
    type: String,
    default: 'Official Certificate',
  },
  studentName: {
    type: String,
    required: true,
    trim: true,
  },
  studentRoll: {
    type: String,
    default: '',
  },
  studentEmail: {
    type: String,
    default: '',
    lowercase: true,
  },
  issueDate: {
    type: String,
    default: () => new Date().toISOString().split('T')[0],
  },
  verifiedBy: {
    type: String,
    default: 'Registrar Office',
  },
  hash: {
    type: String,
    required: true,
  },
  status: {
    type: String,
    default: 'VERIFIED',
  },
  isUploaded: {
    type: Boolean,
    default: false,
  },
  fileName: String,
  fileSize: String,
  fileType: String,
  fileData: String,
    institutionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Institution',
      index: true,
      default: null,
    },
}, { timestamps: true });

vaultDocumentSchema.index({ institutionId: 1, docId: 1 }, { unique: true });

module.exports = mongoose.model('VaultDocument', vaultDocumentSchema);
