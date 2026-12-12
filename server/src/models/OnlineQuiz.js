const mongoose = require('mongoose');

const quizQuestionSchema = new mongoose.Schema(
  {
    questionText: { type: String, required: true, trim: true },
    options: {
      type: [{ type: String, required: true, trim: true }],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length >= 2 && arr.length <= 6,
        message: 'Each question must have between 2 and 6 options.',
      },
    },
    correctOptionIndex: { type: Number, required: true, min: 0 },
    marks: { type: Number, default: 1, min: 1 },
  },
  { _id: false }
);

const onlineQuizSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    subject: { type: String, required: true, trim: true },
    gradeClass: { type: String, required: true, trim: true },
    section: { type: String, default: 'All', trim: true },
    term: { type: String, default: 'Mid-Term 2026', trim: true },
    durationMinutes: { type: Number, default: 20, min: 2, max: 180 },
    totalMarks: { type: Number, default: 0 },
    passingMarks: { type: Number, default: 0 },
    syncToExamName: { type: String, default: '', trim: true },
    questions: { type: [quizQuestionSchema], default: [] },
    status: {
      type: String,
      enum: ['DRAFT', 'PUBLISHED', 'CLOSED'],
      default: 'DRAFT',
    },
    createdByName: { type: String, default: '', trim: true },
    createdByEmail: { type: String, default: '', lowercase: true, trim: true },
    publishedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

onlineQuizSchema.index({ institutionId: 1, gradeClass: 1, status: 1 });

module.exports = mongoose.model('OnlineQuiz', onlineQuizSchema);
