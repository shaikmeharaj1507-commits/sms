const mongoose = require('mongoose');

const bookSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },
    author: {
      type: String,
      required: true,
      trim: true,
    },
    category: {
      type: String,
      default: 'General',
      trim: true,
    },
    isbn: {
      type: String,
      trim: true,
      default: '',
    },
    totalCopies: {
      type: Number,
      default: 1,
      min: 1,
    },
    available: {
      type: Number,
      default: 1,
      min: 0,
    },
    shelfLocation: {
      type: String,
      default: 'Shelf A-1',
    },
    institutionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Institution',
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Book', bookSchema);
