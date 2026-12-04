const mongoose = require('mongoose');

const adminComplaintSchema = new mongoose.Schema(
  {
    institutionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Institution',
      default: null,
    },
    ticketId: {
      type: String,
      required: true,
    },
    complainantName: {
      type: String,
      required: true,
    },
    complainantRole: {
      type: String,
      enum: ['STUDENT', 'PARENT', 'FACULTY', 'STAFF', 'OTHER'],
      default: 'STUDENT',
    },
    complainantEmail: {
      type: String,
      default: '',
    },
    category: {
      type: String,
      enum: ['Academic', 'Hostel', 'Transport', 'Finance', 'Infrastructure', 'Discipline', 'General'],
      default: 'General',
    },
    subject: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      required: true,
    },
    priority: {
      type: String,
      enum: ['LOW', 'MEDIUM', 'HIGH', 'URGENT'],
      default: 'MEDIUM',
    },
    status: {
      type: String,
      enum: ['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'],
      default: 'OPEN',
    },
    assignedTo: {
      type: String,
      default: 'Grievance Committee',
    },
    resolutionNote: {
      type: String,
      default: '',
    },
    resolvedDate: {
      type: String,
      default: '',
    },
  },
  { timestamps: true }
);

adminComplaintSchema.index({ institutionId: 1, ticketId: 1 }, { unique: true });

module.exports = mongoose.model('AdminComplaint', adminComplaintSchema);
