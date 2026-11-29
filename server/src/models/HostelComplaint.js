const mongoose = require('mongoose');

const hostelComplaintSchema = new mongoose.Schema(
  {
    ticketId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    residentName: {
      type: String,
      required: [true, 'Resident name is required'],
      trim: true,
    },
    residentRoll: {
      type: String,
      required: [true, 'Roll number is required'],
      trim: true,
    },
    roomNo: {
      type: String,
      required: true,
      trim: true,
    },
    blockName: {
      type: String,
      default: 'Tagore Boys Hostel (Block A)',
      trim: true,
    },
    category: {
      type: String,
      enum: ['Electrical', 'Plumbing', 'Carpentry', 'Wi-Fi', 'Cleanliness', 'Other'],
      default: 'Electrical',
    },
    priority: {
      type: String,
      enum: ['LOW', 'MEDIUM', 'HIGH', 'URGENT'],
      default: 'MEDIUM',
    },
    description: {
      type: String,
      required: [true, 'Complaint description is required'],
      trim: true,
    },
    status: {
      type: String,
      enum: ['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'],
      default: 'OPEN',
    },
    assignedStaff: {
      type: String,
      default: 'Campus Maintenance Team',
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

module.exports = mongoose.model('HostelComplaint', hostelComplaintSchema);
