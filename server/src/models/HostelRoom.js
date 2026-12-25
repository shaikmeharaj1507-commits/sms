const mongoose = require('mongoose');

const hostelRoomSchema = new mongoose.Schema(
  {
    blockName: {
      type: String,
      required: [true, 'Block name is required'],
      trim: true,
    },
    roomNo: {
      type: String,
      required: [true, 'Room number is required'],
      trim: true,
    },
    floor: {
      type: String,
      default: '1st Floor',
      trim: true,
    },
    roomType: {
      type: String,
      enum: ['Single', 'Double', 'Triple', '4-Sharing', 'Flexible'],
      default: 'Flexible',
    },
    capacity: {
      type: Number,
      default: 0,
      min: 0,
    },
    tableHeaders: {
      type: mongoose.Schema.Types.Mixed,
      default: () => ({
        studentName: 'Name',
        gradeClass: 'Class',
        studentRoll: 'Roll No',
        guardianName: 'Parent Name',
        guardianPhone: 'Parent Phone Number',
      }),
    },
    extraColumns: {
      type: [String],
      default: [],
    },
    occupied: {
      type: Number,
      default: 0,
      min: 0,
    },
    status: {
      type: String,
      enum: ['AVAILABLE', 'FULL', 'MAINTENANCE'],
      default: 'AVAILABLE',
    },
    amenities: {
      type: [String],
      default: ['Wi-Fi', 'Attached Bath', 'Study Table'],
    },
    wardenName: {
      type: String,
      default: '',
    },
    wardenEmail: {
      type: String,
      lowercase: true,
      trim: true,
      default: '',
    },
    wardenPhone: {
      type: String,
      default: '',
    },
    curfewTime: {
      type: String,
      default: '09:30 PM',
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

module.exports = mongoose.model('HostelRoom', hostelRoomSchema);
