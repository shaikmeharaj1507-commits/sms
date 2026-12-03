const Exam = require('../models/Exam');
const ExamResult = require('../models/ExamResult');
const { logAudit } = require('../utils/auditLogger');

exports.getExams = async (req, res, next) => {
  try {
    const exams = await Exam.find().sort({ date: 1, createdAt: -1 });
    res.status(200).json({ success: true, count: exams.length, data: exams, exams });
  } catch (err) {
    next(err);
  }
};

exports.createExam = async (req, res, next) => {
  try {
    const { term, subject, gradeClass, date, room, totalMarks, status } = req.body;
    if (!term || !subject || !gradeClass || !date) {
      return res.status(400).json({ success: false, message: 'Exam term, subject, class, and date are required.' });
    }
    const exam = await Exam.create({
      term: term.trim(),
      subject: subject.trim(),
      gradeClass: gradeClass.trim(),
      date,
      room: room || 'Hall A',
      totalMarks: Number(totalMarks) || 100,
      status: status || 'Scheduled',
    });
    res.status(201).json({ success: true, message: `Exam for "${exam.subject}" scheduled successfully!`, data: exam });
  } catch (err) {
    next(err);
  }
};

exports.deleteExam = async (req, res, next) => {
  try {
    const exam = await Exam.findByIdAndDelete(req.params.id);
    if (!exam) return res.status(404).json({ success: false, message: 'Exam not found.' });
    res.status(200).json({ success: true, message: 'Exam removed successfully.' });
  } catch (err) {
    next(err);
  }
};

// Exam Results / Marksheets
exports.getExamResults = async (req, res, next) => {
  try {
    const { examTerm, gradeClass } = req.query;
    const query = {};
    if (examTerm && examTerm !== 'ALL') query.examTerm = examTerm;
    if (gradeClass && gradeClass !== 'ALL') query.gradeClass = gradeClass;

    const results = await ExamResult.find(query).sort({ percentage: -1, createdAt: -1 });
    const ranked = results.map((r, idx) => ({
      ...r.toObject(),
      rank: idx + 1,
    }));

    res.status(200).json({ success: true, count: ranked.length, data: ranked, results: ranked });
  } catch (err) {
    next(err);
  }
};

exports.createExamResult = async (req, res, next) => {
  try {
    const { examTerm, rollNo, studentName, studentEmail, gradeClass, marks } = req.body;
    if (!rollNo || !studentName) {
      return res.status(400).json({ success: false, message: 'Roll number and student name are required.' });
    }

    const math = Number(marks?.math || 0);
    const science = Number(marks?.science || 0);
    const english = Number(marks?.english || 0);
    const social = Number(marks?.social || 0);
    const cs = Number(marks?.cs || 0);

    const total = math + science + english + social + cs;
    const max = 500;
    const percentage = Number(((total / max) * 100).toFixed(1));
    const grade = percentage >= 90 ? 'A+' : percentage >= 80 ? 'A' : percentage >= 70 ? 'B' : percentage >= 60 ? 'C' : percentage >= 40 ? 'D' : 'F';
    const status = percentage >= 75 ? 'Passed with Distinction' : percentage >= 40 ? 'Passed' : 'Needs Improvement';

    const result = await ExamResult.create({
      examTerm: examTerm || 'Mid-Term Examinations 2026',
      rollNo: rollNo.trim(),
      studentName: studentName.trim(),
      studentEmail: (studentEmail || '').toLowerCase(),
      gradeClass: gradeClass || 'Grade 10-A',
      marks: { math, science, english, social, cs },
      total,
      max,
      percentage,
      grade,
      status,
    });

    await logAudit({
      actor: req.user?.name || 'Faculty',
      actorEmail: req.user?.email,
      actorRole: req.user?.role,
      action: 'PUBLISH_EXAM_MARKS',
      resource: `${result.studentName} (${result.rollNo}) - ${result.percentage}%`,
      req,
    });

    res.status(201).json({ success: true, message: 'Student marksheet saved to database!', data: result });
  } catch (err) {
    next(err);
  }
};

exports.deleteExamResult = async (req, res, next) => {
  try {
    const result = await ExamResult.findByIdAndDelete(req.params.id);
    if (!result) return res.status(404).json({ success: false, message: 'Marksheet record not found.' });
    res.status(200).json({ success: true, message: 'Marksheet record deleted.' });
  } catch (err) {
    next(err);
  }
};
