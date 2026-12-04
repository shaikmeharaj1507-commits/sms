const mongoose = require('mongoose');

const auditLogSchema = new mongoose.Schema({
  eventId: {
    type: String,
    required: true,
  },
  actor: {
    type: String,
    required: true,
  },
  actorEmail: {
    type: String,
    default: '',
  },
  actorRole: {
    type: String,
    default: 'SYSTEM',
  },
  institutionId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Institution',
    index: true,
    default: null,
  },
  action: {
    type: String,
    required: true,
  },
  resource: {
    type: String,
    required: true,
  },
  ip: {
    type: String,
    default: '127.0.0.1',
  },
}, { timestamps: true });

module.exports = mongoose.model('AuditLog', auditLogSchema);
