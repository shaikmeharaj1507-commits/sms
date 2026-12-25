const Exam = require('../models/Exam');
const ExamResult = require('../models/ExamResult');
const ExamScheduleSlot = require('../models/ExamScheduleSlot');
const ResultPublicationBatch = require('../models/ResultPublicationBatch');
const TeacherAllocation = require('../models/TeacherAllocation');
const Student = require('../models/Student');
const { resolveStudentForUser, escapeRegex } = require('../utils/resolveStudentForUser');
const { logAudit } = require('../utils/auditLogger');
const { emitRealtimeEvent } = require('../utils/realtimeEvents');

const ADMIN_ROLES = ['SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'EXAM_CONTROLLER'];

const normalizeClassToken = (val = '') =>
  String(val || '')
    .toLowerCase()
    .replace(/\b(grade|class|std|standard)\b/g, '')
    .replace(/[^a-z0-9]/g, '');

const buildClassCandidates = (gradeClass = '', section = '') => {
  const g = String(gradeClass || '').trim();
  const s = String(section || '').trim();
  const candidates = new Set();
  if (g) {
    candidates.add(g.toLowerCase());
    candidates.add(normalizeClassToken(g));
    if (s) {
      candidates.add(`${g}-${s}`.toLowerCase());
      candidates.add(`${g} ${s}`.toLowerCase());
      candidates.add(`${g} / ${s}`.toLowerCase());
      candidates.add(normalizeClassToken(`${g}${s}`));
    }
  }
  return Array.from(candidates).filter(Boolean);
};

const teacherHasClass = async (req, gradeClass, section = '') => {
  if (req.user?.role !== 'TEACHER') return true;
  const allocations = await TeacherAllocation.find({
    teacherEmail: String(req.user.email || '').toLowerCase().trim(),
    status: 'Active',
  }).select('className section');
  const candidates = new Set(buildClassCandidates(gradeClass, section));
  return allocations.some((alloc) => {
    const allocCandidates = buildClassCandidates(alloc.className, alloc.section);
    return allocCandidates.some((c) => candidates.has(c));
  });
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
      emitRealtimeEvent({
        event: 'exam_updated',
        roles: ['INSTITUTION_ADMIN', 'PRINCIPAL', 'EXAM_CONTROLLER', 'TEACHER', 'STUDENT', 'PARENT'],
        data: { term, gradeClass, count: createdExams.length },
      });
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
    emitRealtimeEvent({
      event: 'exam_updated',
      roles: ['INSTITUTION_ADMIN', 'PRINCIPAL', 'EXAM_CONTROLLER', 'TEACHER', 'STUDENT', 'PARENT'],
      data: { examId: exam._id },
    });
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
    emitRealtimeEvent({
      event: 'exam_updated',
      roles: ['INSTITUTION_ADMIN', 'PRINCIPAL', 'EXAM_CONTROLLER', 'TEACHER', 'STUDENT', 'PARENT'],
      data: { examId: exam._id },
    });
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
    emitRealtimeEvent({
      event: 'exam_updated',
      roles: ['INSTITUTION_ADMIN', 'PRINCIPAL', 'EXAM_CONTROLLER', 'TEACHER'],
      data: { examId: exam._id, deleted: true },
    });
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

const computeMarksheetSummary = (marksInput = {}) => {
  const math = Number(marksInput?.math ?? 0);
  const science = Number(marksInput?.science ?? 0);
  const english = Number(marksInput?.english ?? 0);
  const social = Number(marksInput?.social ?? 0);
  const cs = Number(marksInput?.cs ?? 0);
  if ([math, science, english, social, cs].some((value) => !Number.isFinite(value) || value < 0 || value > 100)) {
    return { error: 'Each subject mark must be between 0 and 100.' };
  }
  const total = math + science + english + social + cs;
  const max = 500;
  const percentage = Number(((total / max) * 100).toFixed(1));
  const grade = percentage >= 90 ? 'A+' : percentage >= 80 ? 'A' : percentage >= 70 ? 'B' : percentage >= 60 ? 'C' : percentage >= 40 ? 'D' : 'F';
  const status = percentage >= 75 ? 'Passed with Distinction' : percentage >= 40 ? 'Passed' : 'Needs Improvement';
  return { marks: { math, science, english, social, cs }, total, max, percentage, grade, status };
};

exports.createExamResult = async (req, res, next) => {
  try {
    const { examTerm, rollNo, studentName, studentEmail, gradeClass, marks } = req.body;
    const rawRoll = String(rollNo || '').trim();
    if (!rawRoll || !String(studentName || '').trim()) {
      return res.status(400).json({ success: false, message: 'Roll number and student name are required.' });
    }

    const rollRegex = new RegExp(`^${escapeRegex(rawRoll)}$`, 'i');
    const student = await Student.findOne({ $or: [{ rollNo: rollRegex }, { studentId: rollRegex }] });
    if (!student) {
      return res.status(404).json({ success: false, message: 'Student roll number is not enrolled in this institution.' });
    }

    if (gradeClass && String(gradeClass).trim()) {
      const providedCandidates = new Set(buildClassCandidates(gradeClass));
      const studentCandidates = buildClassCandidates(student.gradeClass, student.section);
      const classMatches = studentCandidates.some((c) => providedCandidates.has(c));
      if (!classMatches) {
        return res.status(400).json({
          success: false,
          message: `The selected class does not match the enrolled student (${student.gradeClass}${student.section ? `-${student.section}` : ''}).`,
        });
      }
    }

    if (!(await teacherHasClass(req, student.gradeClass, student.section))) {
      return res.status(403).json({ success: false, message: 'You may only record results for your assigned classes.' });
    }

    const normalizedTerm = String(examTerm || '').trim();
    if (!normalizedTerm) {
      return res.status(400).json({ success: false, message: 'Examination term is required.' });
    }

    const canonicalRoll = String(student.rollNo || student.studentId || rawRoll).trim();
    const existingResult = await ExamResult.findOne({
      examTerm: new RegExp(`^${escapeRegex(normalizedTerm)}$`, 'i'),
      rollNo: new RegExp(`^${escapeRegex(canonicalRoll)}$`, 'i'),
    }).select('_id');
    if (existingResult) {
      return res.status(409).json({
        success: false,
        message: 'A result for this student and examination already exists in this institution.',
      });
    }

    const summary = computeMarksheetSummary(marks);
    if (summary.error) {
      return res.status(400).json({ success: false, message: summary.error });
    }

    const result = await ExamResult.create({
      examTerm: normalizedTerm,
      rollNo: canonicalRoll,
      studentName: student.name,
      studentEmail: student.email || String(studentEmail || '').toLowerCase(),
      gradeClass: student.gradeClass || '',
      section: student.section || '',
      ...summary,
    });

    await logAudit({
      actor: req.user?.name || 'Faculty',
      actorEmail: req.user?.email,
      actorRole: req.user?.role,
      action: 'PUBLISH_EXAM_MARKS',
      resource: `${result.studentName} (${result.rollNo}) - ${result.percentage}%`,
      req,
    });

    emitRealtimeEvent({
      event: 'exam_updated',
      roles: ['EXAM_CONTROLLER', 'INSTITUTION_ADMIN', 'PRINCIPAL'],
      emails: [student.email, student.parentEmail].filter(Boolean),
      institutionId: result.institutionId || req.tenantId || req.user?.institutionId,
      data: { action: 'RESULT_SAVED', resultId: result._id },
    });

    res.status(201).json({ success: true, message: 'Student marksheet saved to database!', data: result });
  } catch (err) {
    next(err);
  }
};

exports.updateExamResult = async (req, res, next) => {
  try {
    const result = await ExamResult.findById(req.params.id);
    if (!result) return res.status(404).json({ success: false, message: 'Marksheet record not found.' });
    if (!(await teacherHasClass(req, result.gradeClass, result.section))) {
      return res.status(403).json({ success: false, message: 'You may only update results for your assigned classes.' });
    }

    const summary = computeMarksheetSummary(req.body?.marks || result.marks);
    if (summary.error) {
      return res.status(400).json({ success: false, message: summary.error });
    }

    if (req.body?.examTerm && String(req.body.examTerm).trim()) {
      result.examTerm = String(req.body.examTerm).trim();
    }
    result.marks = summary.marks;
    result.total = summary.total;
    result.max = summary.max;
    result.percentage = summary.percentage;
    result.grade = summary.grade;
    result.status = summary.status;
    await result.save();

    emitRealtimeEvent({
      event: 'exam_updated',
      roles: ['EXAM_CONTROLLER', 'INSTITUTION_ADMIN', 'PRINCIPAL'],
      emails: [result.studentEmail].filter(Boolean),
      institutionId: result.institutionId || req.tenantId || req.user?.institutionId,
      data: { action: 'RESULT_UPDATED', resultId: result._id },
    });

    res.status(200).json({ success: true, message: 'Student marksheet updated successfully!', data: result });
  } catch (err) {
    next(err);
  }
};

exports.deleteExamResult = async (req, res, next) => {
  try {
    const result = await ExamResult.findById(req.params.id);
    if (!result) return res.status(404).json({ success: false, message: 'Marksheet record not found.' });
    if (!await teacherHasClass(req, result.gradeClass, result.section)) return res.status(403).json({ success: false, message: 'You may only delete results for your assigned classes.' });
    await ExamResult.deleteOne({ _id: result._id });
    res.status(200).json({ success: true, message: 'Marksheet record deleted.' });
  } catch (err) {
    next(err);
  }
};

// Exam Controller Suite: Seating Slots & Result Moderation/Publication
exports.getControllerDashboard = async (req, res, next) => {
  try {
    const [exams, slots, results, batches, studentCount] = await Promise.all([
      Exam.find().sort({ date: 1 }).limit(30),
      ExamScheduleSlot.find().sort({ examDate: 1, startTime: 1 }).limit(40),
      ExamResult.find().lean(),
      ResultPublicationBatch.find().sort({ updatedAt: -1 }),
      Student.countDocuments(),
    ]);

    const publishedBatches = batches.filter((b) => b.moderationStatus === 'PUBLISHED').length;
    const passCount = results.filter((r) => Number(r.percentage) >= 40).length;
    const avgPercentage =
      results.length > 0
        ? Number((results.reduce((acc, r) => acc + (Number(r.percentage) || 0), 0) / results.length).toFixed(1))
        : 0;
    const passRate = results.length > 0 ? Number(((passCount / results.length) * 100).toFixed(1)) : 0;

    res.status(200).json({
      success: true,
      data: {
        stats: {
          scheduledExams: exams.length,
          publishedSlots: slots.filter((s) => s.status === 'PUBLISHED').length,
          totalSlots: slots.length,
          resultsRecorded: results.length,
          publishedBatches,
          totalStudents: studentCount,
          avgPercentage,
          passRate,
        },
        exams,
        slots,
        batches,
      },
    });
  } catch (err) {
    next(err);
  }
};

exports.getExamSlots = async (req, res, next) => {
  try {
    const role = String(req.user?.role || '').toUpperCase();
    const filter = {};
    if (role === 'STUDENT' || role === 'PARENT') {
      const { student, awaitingApproval } = await resolveStudentForUser(req.user);
      if (!student || (role === 'PARENT' && awaitingApproval)) {
        return res.status(200).json({ success: true, slots: [], data: [] });
      }
      filter.gradeClass = student.gradeClass;
      filter.status = { $in: ['PUBLISHED', 'COMPLETED'] };
    }
    const slots = await ExamScheduleSlot.find(filter).sort({ examDate: 1, startTime: 1 });
    res.status(200).json({ success: true, count: slots.length, slots, data: slots });
  } catch (err) {
    next(err);
  }
};

exports.createExamSlot = async (req, res, next) => {
  try {
    const {
      term,
      subject,
      gradeClass,
      section = 'All',
      examDate,
      startTime,
      endTime,
      room,
      seatRange = '',
      invigilatorName = '',
      invigilatorEmail = '',
      status = 'PUBLISHED',
    } = req.body;

    if (!term || !subject || !gradeClass || !examDate || !startTime || !endTime || !room) {
      return res.status(400).json({
        success: false,
        message: 'Term, subject, grade/class, date, time window, and hall/room are required.',
      });
    }

    const slot = await ExamScheduleSlot.create({
      term: String(term).trim(),
      subject: String(subject).trim(),
      gradeClass: String(gradeClass).trim(),
      section: String(section).trim(),
      examDate: String(examDate).trim(),
      startTime: String(startTime).trim(),
      endTime: String(endTime).trim(),
      room: String(room).trim(),
      seatRange: String(seatRange).trim(),
      invigilatorName: String(invigilatorName).trim(),
      invigilatorEmail: String(invigilatorEmail).trim().toLowerCase(),
      status: ['DRAFT', 'PUBLISHED', 'COMPLETED'].includes(status) ? status : 'PUBLISHED',
      createdBy: req.user?.name || 'Exam Controller',
    });

    emitRealtimeEvent({
      event: 'exam_updated',
      roles: ['EXAM_CONTROLLER', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'TEACHER', 'STUDENT', 'PARENT'],
      emails: slot.invigilatorEmail ? [slot.invigilatorEmail] : [],
      data: { action: 'SLOT_CREATED', slotId: slot._id, gradeClass: slot.gradeClass },
    });

    res.status(201).json({ success: true, message: 'Exam hall & invigilation slot saved.', slot, data: slot });
  } catch (err) {
    next(err);
  }
};

exports.updateExamSlotStatus = async (req, res, next) => {
  try {
    const {
      status,
      term,
      subject,
      gradeClass,
      section,
      examDate,
      startTime,
      endTime,
      room,
      seatRange,
      invigilatorName,
      invigilatorEmail,
    } = req.body;

    const existing = await ExamScheduleSlot.findById(req.params.id);
    if (!existing) return res.status(404).json({ success: false, message: 'Exam slot not found.' });

    if (status !== undefined) {
      if (!['DRAFT', 'PUBLISHED', 'COMPLETED'].includes(status)) {
        return res.status(400).json({ success: false, message: 'Invalid exam slot status.' });
      }
      existing.status = status;
    }
    if (term !== undefined && String(term).trim()) existing.term = String(term).trim();
    if (subject !== undefined && String(subject).trim()) existing.subject = String(subject).trim();
    if (gradeClass !== undefined && String(gradeClass).trim()) existing.gradeClass = String(gradeClass).trim();
    if (section !== undefined) existing.section = String(section).trim() || 'All';
    if (examDate !== undefined && String(examDate).trim()) existing.examDate = String(examDate).trim();
    if (startTime !== undefined && String(startTime).trim()) existing.startTime = String(startTime).trim();
    if (endTime !== undefined && String(endTime).trim()) existing.endTime = String(endTime).trim();
    if (room !== undefined && String(room).trim()) existing.room = String(room).trim();
    if (seatRange !== undefined) existing.seatRange = String(seatRange).trim();
    if (invigilatorName !== undefined) existing.invigilatorName = String(invigilatorName).trim();
    if (invigilatorEmail !== undefined) existing.invigilatorEmail = String(invigilatorEmail).trim().toLowerCase();

    const slot = await existing.save();
    emitRealtimeEvent({
      event: 'exam_updated',
      roles: ['EXAM_CONTROLLER', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'TEACHER', 'STUDENT', 'PARENT'],
      institutionId: req.tenantId || req.user?.institutionId,
      data: { action: 'SLOT_UPDATED', slotId: slot._id, status: slot.status },
    });
    res.status(200).json({ success: true, message: `Exam slot "${slot.subject}" updated (${slot.status}).`, slot, data: slot });
  } catch (err) {
    next(err);
  }
};

exports.deleteExamSlot = async (req, res, next) => {
  try {
    const slot = await ExamScheduleSlot.findByIdAndDelete(req.params.id);
    if (!slot) return res.status(404).json({ success: false, message: 'Exam slot not found.' });
    emitRealtimeEvent({
      event: 'exam_updated',
      roles: ['EXAM_CONTROLLER', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'TEACHER'],
      data: { action: 'SLOT_DELETED', slotId: slot._id },
    });
    res.status(200).json({ success: true, message: 'Exam slot removed.' });
  } catch (err) {
    next(err);
  }
};

exports.publishResultBatch = async (req, res, next) => {
  try {
    const { term, gradeClass, section = 'All', moderationStatus = 'PUBLISHED', remarks = '' } = req.body;
    if (!term || !gradeClass) {
      return res.status(400).json({ success: false, message: 'Exam term and grade/class are required.' });
    }
    if (!['OPEN', 'LOCKED', 'PUBLISHED'].includes(moderationStatus)) {
      return res.status(400).json({ success: false, message: 'Invalid batch moderation status.' });
    }

    const batch = await ResultPublicationBatch.findOneAndUpdate(
      { term: String(term).trim(), gradeClass: String(gradeClass).trim(), section: String(section).trim() },
      {
        moderationStatus,
        remarks: String(remarks).trim(),
        publishedAt: moderationStatus === 'PUBLISHED' ? new Date() : null,
        publishedBy: req.user?.name || 'Exam Controller',
      },
      { upsert: true, new: true }
    );

    const targets = await Student.find({ gradeClass: String(gradeClass).trim() }).select('email parentEmail');
    emitRealtimeEvent({
      event: 'exam_updated',
      roles: ['EXAM_CONTROLLER', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'TEACHER', 'STUDENT', 'PARENT'],
      emails: targets.flatMap((s) => [s.email, s.parentEmail]).filter(Boolean),
      data: { action: 'BATCH_STATUS', term: batch.term, gradeClass: batch.gradeClass, moderationStatus },
    });

    res.status(200).json({
      success: true,
      message: `${batch.term} (${batch.gradeClass}) marked as ${moderationStatus}.`,
      batch,
      data: batch,
    });
  } catch (err) {
    next(err);
  }
};
