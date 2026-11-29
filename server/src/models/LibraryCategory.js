const mongoose = require('mongoose');

const libraryCategorySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    code: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    shelfLocation: {
      type: String,
      trim: true,
      default: 'Zone A',
    },
    institutionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Institution',
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('LibraryCategory', libraryCategorySchema);
