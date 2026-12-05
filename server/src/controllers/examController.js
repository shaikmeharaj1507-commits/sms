const Exam = require('../models/Exam');
const ExamResult = require('../models/ExamResult');
const TeacherAllocation = require('../models/TeacherAllocation');
const Student = require('../models/Student');
const { resolveStudentForUser } = require('../utils/resolveStudentForUser');
const { logAudit } = require('../utils/auditLogger');
const { emitRealtimeEvent } = require('../utils/realtimeEvents');

const ADMIN_ROLES = ['SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL'];
const teacherHasClass = async (req, gradeClass) => {
  if (req.user?.role !== 'TEACHER') return true;
  return Boolean(await TeacherAllocation.exists({
    teacherEmail: String(req.user.email || '').toLowerCase().trim(),
    className: String(gradeClass || '').trim(),
    status: 'Active',
  }));
};

exports.getExams = async (req, res, next) => {
  try {
    const query = {};
    if (req.user?.role === 'STUDENT' || req.user?.role === 'PARENT') {
      const { student, awaitingApproval } = await resolveStudentForUser(req.user);
      if (!student || (req.user.role === 'PARENT' && awaitingApproval)) return res.status(200).json({ success: true, count: 0, data: [], exams: [] });
      query.gradeClass = student.gradeClass;
    } else if (req.user?.role === 'TEACHER') {
      const allocations = await TeacherAllocation.find({ teacherEmail: req.user.email, status: 'Active' }).select('className');
      query.gradeClass = { $in: [...new Set(allocations.map((item) => item.className))] };
    } else if (!ADMIN_ROLES.includes(req.user?.role)) {
      return res.status(403).json({ success: false, message: 'You are not authorized to view exam schedules.' });
    }
    const exams = await Exam.find(query).sort({ date: 1, createdAt: -1 });
    res.status(200).json({ success: true, count: exams.length, data: exams, exams });
  } catch (err) {
    next(err);
  }
};

exports.createExam = async (req, res, next) => {
  try {
    const { term, subject, gradeClass, date, room, totalMarks, status, entries } = req.body;

    if (Array.isArray(entries) && entries.length > 0) {
      if (!term || !gradeClass) {
        return res.status(400).json({ success: false, message: 'Exam term and class/section are required.' });
      }
      const validDocs = entries
        .filter((e) => e && String(e.subject || '').trim() && String(e.date || '').trim())
        .map((e) => ({
          term: String(term).trim(),
          subject: String(e.subject).trim(),
          gradeClass: String(gradeClass).trim(),
          date: String(e.date).trim(),
          room: String(e.room !== undefined ? e.room : (room || 'Hall A')).trim(),
          totalMarks: Number(e.totalMarks !== undefined ? e.totalMarks : totalMarks) || 100,
          status: status || 'Scheduled',
        }));

      if (req.user?.role === 'TEACHER') {
        const allowed = await Promise.all(validDocs.map((entry) => teacherHasClass(req, entry.gradeClass)));
        if (allowed.some((isAllowed) => !isAllowed)) return res.status(403).json({ success: false, message: 'You may only schedule exams for your assigned classes.' });
      }

      if (validDocs.length === 0) {
        return res.status(400).json({ success: false, message: 'Please provide at least one subject with an exam date.' });
      }

      const createdExams = await Exam.insertMany(validDocs);
      emitRealtimeEvent({ event: 'exam_updated', roles: ['*'], data: { term, gradeClass, count: createdExams.length } });
      return res.status(201).json({
        success: true,
        message: `Scheduled ${createdExams.length} subject examination(s) for ${term} (${gradeClass})!`,
        count: createdExams.length,
        data: createdExams,
      });
    }

    if (!term || !subject || !gradeClass || !date) {
      return res.status(400).json({ success: false, message: 'Exam term, subject, class, and date are required.' });
    }
    if (!await teacherHasClass(req, gradeClass)) return res.status(403).json({ success: false, message: 'You may only schedule exams for your assigned classes.' });
    const exam = await Exam.create({
      term: term.trim(),
      subject: subject.trim(),
      gradeClass: gradeClass.trim(),
      date,
      room: (room || '').trim(),
      totalMarks: Number(totalMarks) || 100,
      status: status || 'Scheduled',
    });
    emitRealtimeEvent({ event: 'exam_updated', roles: ['*'], data: { examId: exam._id } });
    res.status(201).json({ success: true, message: `Exam for "${exam.subject}" scheduled successfully!`, data: exam });
  } catch (err) {
    next(err);
  }
};

exports.updateExam = async (req, res, next) => {
  try {
    const { term, subject, gradeClass, date, room, totalMarks, status } = req.body;
    const exam = await Exam.findById(req.params.id);
    if (!exam) return res.status(404).json({ success: false, message: 'Exam not found.' });
    if (!await teacherHasClass(req, exam.gradeClass) || (req.user?.role === 'TEACHER' && !await teacherHasClass(req, gradeClass || exam.gradeClass))) {
      return res.status(403).json({ success: false, message: 'You may only update exams for your assigned classes.' });
    }

    if (term !== undefined) exam.term = String(term).trim();
    if (subject !== undefined) exam.subject = String(subject).trim();
    if (gradeClass !== undefined) exam.gradeClass = String(gradeClass).trim();
    if (date !== undefined) exam.date = String(date).trim();
    if (room !== undefined) exam.room = String(room).trim();
    if (totalMarks !== undefined) exam.totalMarks = Number(totalMarks) || 100;
    if (status !== undefined) exam.status = status;

    await exam.save();
    emitRealtimeEvent({ event: 'exam_updated', roles: ['*'], data: { examId: exam._id } });
    res.status(200).json({ success: true, message: `Exam "${exam.subject}" updated successfully!`, data: exam });
  } catch (err) {
    next(err);
  }
};

exports.deleteExam = async (req, res, next) => {
  try {
    const exam = await Exam.findById(req.params.id);
    if (!exam) return res.status(404).json({ success: false, message: 'Exam not found.' });
    if (!await teacherHasClass(req, exam.gradeClass)) return res.status(403).json({ success: false, message: 'You may only delete exams for your assigned classes.' });
    await Exam.deleteOne({ _id: exam._id });
    emitRealtimeEvent({ event: 'exam_updated', roles: ['*'], data: { examId: exam._id, deleted: true } });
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
    if (req.user?.role === 'STUDENT' || req.user?.role === 'PARENT') {
      const { student, awaitingApproval } = await resolveStudentForUser(req.user);
      if (!student || (req.user.role === 'PARENT' && awaitingApproval)) return res.status(200).json({ success: true, count: 0, data: [], results: [] });
      query.$or = student.email
        ? [{ studentEmail: student.email }, ...(student.rollNo ? [{ rollNo: student.rollNo }] : [])]
        : [{ rollNo: student.rollNo || '__NO_ROLL__' }];
    } else if (req.user?.role === 'TEACHER') {
      const allocations = await TeacherAllocation.find({ teacherEmail: req.user.email, status: 'Active' }).select('className');
      query.gradeClass = { $in: [...new Set(allocations.map((item) => item.className))] };
    } else if (!ADMIN_ROLES.includes(req.user?.role)) {
      return res.status(403).json({ success: false, message: 'You are not authorized to view exam results.' });
    }
    if (examTerm && examTerm !== 'ALL') query.examTerm = examTerm;
    if (gradeClass && gradeClass !== 'ALL' && ADMIN_ROLES.includes(req.user?.role)) {
      const separator = String(gradeClass).lastIndexOf('-');
      const grade = separator > 0 ? String(gradeClass).slice(0, separator).trim() : '';
      const section = separator > 0 ? String(gradeClass).slice(separator + 1).trim() : '';
      if (grade && section) query.$and = [...(query.$and || []), { $or: [{ gradeClass }, { gradeClass: grade, section }] }];
      else query.gradeClass = gradeClass;
    }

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

    const student = await Student.findOne({ rollNo: String(rollNo).trim() });
    if (!student) return res.status(404).json({ success: false, message: 'Student roll number is not enrolled in this institution.' });
    if (gradeClass && String(gradeClass).trim() !== String(student.gradeClass || '').trim()) {
      return res.status(400).json({ success: false, message: 'The selected class does not match the enrolled student.' });
    }
    if (!await teacherHasClass(req, student.gradeClass)) return res.status(403).json({ success: false, message: 'You may only record results for your assigned classes.' });
    const normalizedTerm = String(examTerm || '').trim();
    if (!normalizedTerm) return res.status(400).json({ success: false, message: 'Examination term is required.' });
    const existingResult = await ExamResult.findOne({ examTerm: normalizedTerm, rollNo: String(rollNo).trim() }).select('_id');
    if (existingResult) return res.status(409).json({ success: false, message: 'A result for this student and examination already exists in this institution.' });

    const math = Number(marks?.math ?? 0);
    const science = Number(marks?.science ?? 0);
    const english = Number(marks?.english ?? 0);
    const social = Number(marks?.social ?? 0);
    const cs = Number(marks?.cs ?? 0);
    if ([math, science, english, social, cs].some((value) => !Number.isFinite(value) || value < 0 || value > 100)) {
      return res.status(400).json({ success: false, message: 'Each subject mark must be between 0 and 100.' });
    }

    const total = math + science + english + social + cs;
    const max = 500;
    const percentage = Number(((total / max) * 100).toFixed(1));
    const grade = percentage >= 90 ? 'A+' : percentage >= 80 ? 'A' : percentage >= 70 ? 'B' : percentage >= 60 ? 'C' : percentage >= 40 ? 'D' : 'F';
    const status = percentage >= 75 ? 'Passed with Distinction' : percentage >= 40 ? 'Passed' : 'Needs Improvement';

    const result = await ExamResult.create({
      examTerm: normalizedTerm,
      rollNo: rollNo.trim(),
      studentName: student.name,
      studentEmail: student.email || String(studentEmail || '').toLowerCase(),
      gradeClass: student.gradeClass || '',
      section: student.section || '',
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
    const result = await ExamResult.findById(req.params.id);
    if (!result) return res.status(404).json({ success: false, message: 'Marksheet record not found.' });
    if (!await teacherHasClass(req, result.gradeClass)) return res.status(403).json({ success: false, message: 'You may only delete results for your assigned classes.' });
    await ExamResult.deleteOne({ _id: result._id });
    res.status(200).json({ success: true, message: 'Marksheet record deleted.' });
  } catch (err) {
    next(err);
  }
};
