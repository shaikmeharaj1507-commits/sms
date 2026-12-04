const mongoose = require('mongoose');

const hostelAttendanceRecordSchema = new mongoose.Schema({
  studentName: { type: String, required: true },
  studentRoll: { type: String, required: true },
  roomNo: { type: String, required: true },
  status: {
    type: String,
    enum: ['PRESENT', 'ABSENT', 'ON_LEAVE', 'LATE'],
    default: 'PRESENT',
  },
  time: { type: String, default: '09:30 PM' },
  remarks: { type: String, default: '' },
});

const hostelAttendanceSchema = new mongoose.Schema(
  {
    date: {
      type: String,
      required: [true, 'Date is required'],
      index: true,
    },
    blockName: {
      type: String,
      required: [true, 'Hostel block is required'],
      default: '',
    },
    records: [hostelAttendanceRecordSchema],
    verifiedBy: {
      type: String,
      default: 'Hostel Warden',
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

module.exports = mongoose.model('HostelAttendance', hostelAttendanceSchema);
