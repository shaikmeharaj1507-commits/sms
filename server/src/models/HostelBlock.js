const mongoose = require('mongoose');

const hostelBlockSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Block name is required'],
      trim: true,
    },
    description: {
      type: String,
      default: '',
      trim: true,
    },
    wardenName: {
      type: String,
      default: '',
      trim: true,
    },
    wardenEmail: {
      type: String,
      lowercase: true,
      trim: true,
      default: '',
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

module.exports = mongoose.model('HostelBlock', hostelBlockSchema);
