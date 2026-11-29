const mongoose = require('mongoose');

const bookIssueSchema = new mongoose.Schema(
  {
    accessionNo: {
      type: String,
      trim: true,
      default: () => `ACC-${Math.floor(1000 + Math.random() * 9000)}`,
    },
    bookTitle: {
      type: String,
      required: true,
      trim: true,
    },
    author: {
      type: String,
      trim: true,
      default: 'Author',
    },
    category: {
      type: String,
      trim: true,
      default: 'General',
    },
    isbn: {
      type: String,
      trim: true,
      default: '',
    },
    studentName: {
      type: String,
      required: true,
      trim: true,
    },
    studentEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    rollNo: {
      type: String,
      trim: true,
      default: '1001',
    },
    gradeClass: {
      type: String,
      trim: true,
      default: 'Grade 10',
    },
    section: {
      type: String,
      trim: true,
      default: 'A',
    },
    issueDate: {
      type: String,
      required: true,
      default: () => new Date().toISOString().split('T')[0],
    },
    dueDate: {
      type: String,
      required: true,
      default: () => {
        const d = new Date();
        d.setDate(d.getDate() + 14);
        return d.toISOString().split('T')[0];
      },
    },
    returnDate: {
      type: String,
      default: null,
    },
    status: {
      type: String,
      enum: ['ISSUED', 'RETURNED', 'OVERDUE', 'LOST', 'DAMAGED'],
      default: 'ISSUED',
    },
    fine: {
      type: Number,
      default: 0,
    },
    fineStatus: {
      type: String,
      enum: ['NONE', 'UNPAID', 'PAID', 'WAIVED'],
      default: 'NONE',
    },
    penaltyReason: {
      type: String,
      default: '',
    },
    remarks: {
      type: String,
      default: '',
    },
    receiptNo: {
      type: String,
      default: '',
    },
    settledDate: {
      type: String,
      default: null,
    },
    renewCount: {
      type: Number,
      default: 0,
    },
    issuedBy: {
      type: String,
      default: 'Central Librarian',
    },
    institutionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Institution',
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('BookIssue', bookIssueSchema);
