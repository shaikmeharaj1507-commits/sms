const mongoose = require('mongoose');

const hostelAnnouncementSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Announcement title is required'],
      trim: true,
    },
    category: {
      type: String,
      enum: ['Curfew & Rules', 'Maintenance Alert', 'Mess & Dining', 'Room Inspection', 'Emergency', 'General'],
      default: 'General',
    },
    targetAudience: {
      type: String,
      default: 'All Hostel Blocks',
    },
    priority: {
      type: String,
      enum: ['NORMAL', 'HIGH', 'URGENT'],
      default: 'NORMAL',
    },
    content: {
      type: String,
      required: [true, 'Announcement body content is required'],
      trim: true,
    },
    postedBy: {
      type: String,
      default: 'Chief Hostel Warden',
    },
    date: {
      type: String,
      default: () => new Date().toISOString().split('T')[0],
    },
    isPinned: {
      type: Boolean,
      default: false,
    },
    institutionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Institution',
      index: true,
      default: null,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('HostelAnnouncement', hostelAnnouncementSchema);
