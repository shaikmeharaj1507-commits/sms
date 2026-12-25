const OnlineQuiz = require('../models/OnlineQuiz');
const QuizAttempt = require('../models/QuizAttempt');
const Student = require('../models/Student');
const ExamResult = require('../models/ExamResult');
const ResultPublicationBatch = require('../models/ResultPublicationBatch');
const Attendance = require('../models/Attendance');
const Subject = require('../models/Subject');
const OfficialReportCard = require('../models/OfficialReportCard');
const Institution = require('../models/Institution');
const InstitutionSetting = require('../models/InstitutionSetting');
const { isGradeWithinRange, normalizeGradeRange } = require('../utils/gradeScope');
const { resolveStudentForUser } = require('../utils/resolveStudentForUser');
const { logAudit } = require('../utils/auditLogger');
const { emitRealtimeEvent } = require('../utils/realtimeEvents');

const computeGradeLetter = (pct) => {
  if (pct >= 90) return 'A+';
  if (pct >= 80) return 'A';
  if (pct >= 70) return 'B';
  if (pct >= 60) return 'C';
  if (pct >= 40) return 'D';
  return 'F';
};

const sanitizeQuizForStudent = (quizDoc) => {
  const obj = typeof quizDoc.toObject === 'function' ? quizDoc.toObject() : { ...quizDoc };
  obj.questions = (obj.questions || []).map((q) => ({
    questionText: q.questionText,
    options: q.options,
    marks: q.marks,
  }));
  return obj;
};

exports.getAssessmentsOverview = async (req, res, next) => {
  try {
    const role = String(req.user?.role || '').toUpperCase();

    if (role === 'STUDENT' || role === 'PARENT') {
      const { student, awaitingApproval } = await resolveStudentForUser(req.user);
      if (!student || (role === 'PARENT' && awaitingApproval)) {
        return res.status(200).json({
          success: true,
          awaitingApproval: Boolean(awaitingApproval),
          quizzes: [],
          attempts: [],
          student: null,
        });
      }

      const [quizzes, attempts] = await Promise.all([
        OnlineQuiz.find({
          status: 'PUBLISHED',
          gradeClass: { $in: [student.gradeClass || '', 'All'] },
        }).sort({ publishedAt: -1, createdAt: -1 }),
        QuizAttempt.find({ studentId: student._id }).sort({ submittedAt: -1, createdAt: -1 }),
      ]);

      return res.status(200).json({
        success: true,
        awaitingApproval: false,
        student,
        quizzes: quizzes.map(sanitizeQuizForStudent),
        attempts,
      });
    }

    const [quizzes, attempts, students] = await Promise.all([
      OnlineQuiz.find().sort({ createdAt: -1 }).limit(60),
      QuizAttempt.find().sort({ submittedAt: -1, createdAt: -1 }).limit(150),
      Student.find({ status: 'Active' }).select('_id studentId name rollNo gradeClass section').sort({ name: 1 }),
    ]);

    res.status(200).json({
      success: true,
      quizzes,
      attempts,
      students,
    });
  } catch (err) {
    next(err);
  }
};

exports.createQuiz = async (req, res, next) => {
  try {
    const {
      title,
      subject,
      gradeClass,
      section = 'All',
      term = 'Mid-Term 2026',
      durationMinutes = 15,
      passingMarks = 1,
      syncToExamName = '',
      questions = [],
      publishNow = true,
    } = req.body;

    if (!title || !subject || !gradeClass || !Array.isArray(questions) || questions.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Quiz title, subject, class, and at least one MCQ question are required.',
      });
    }

    if (gradeClass !== 'All') {
      const inst = req.institution || (req.tenantId ? await Institution.findById(req.tenantId).lean() : null);
      const setting = !inst?.gradeRange ? await InstitutionSetting.findOne().select('gradeRange').lean().catch(() => null) : null;
      const range = normalizeGradeRange(inst?.gradeRange || setting?.gradeRange);
      if (!isGradeWithinRange(gradeClass, range)) {
        return res.status(400).json({
          success: false,
          message: `Class "${gradeClass}" is outside your institution grade range (${range}).`,
        });
      }
    }

    let totalMarks = 0;
    const cleanQuestions = [];
    for (const q of questions) {
      const opts = Array.isArray(q.options) ? q.options.map((o) => String(o || '').trim()).filter(Boolean) : [];
      const correctIdx = Number(q.correctOptionIndex);
      const qMarks = Math.max(1, Number(q.marks) || 1);
      if (!q.questionText || opts.length < 2 || Number.isNaN(correctIdx) || correctIdx < 0 || correctIdx >= opts.length) {
        return res.status(400).json({
          success: false,
          message: 'Every question requires prompt text, at least 2 options, and a valid correct option index.',
        });
      }
      totalMarks += qMarks;
      cleanQuestions.push({
        questionText: String(q.questionText).trim(),
        options: opts,
        correctOptionIndex: correctIdx,
        marks: qMarks,
      });
    }

    const quiz = await OnlineQuiz.create({
      title: String(title).trim(),
      subject: String(subject).trim(),
      gradeClass: String(gradeClass).trim(),
      section: String(section || 'All').trim(),
      term: String(term || 'Mid-Term 2026').trim(),
      durationMinutes: Math.max(2, Math.min(180, Number(durationMinutes) || 15)),
      totalMarks,
      passingMarks: Math.min(totalMarks, Math.max(1, Number(passingMarks) || Math.ceil(totalMarks * 0.4))),
      syncToExamName: String(syncToExamName || '').trim(),
      questions: cleanQuestions,
      status: publishNow ? 'PUBLISHED' : 'DRAFT',
      publishedAt: publishNow ? new Date() : null,
      createdByName: req.user?.name || 'Teacher',
      createdByEmail: String(req.user?.email || '').toLowerCase().trim(),
    });

    await logAudit({
      actor: req.user?.name || 'Teacher',
      actorEmail: req.user?.email,
      actorRole: req.user?.role,
      action: 'CREATE_ONLINE_QUIZ',
      resource: `${quiz.title} (${quiz.gradeClass}, ${totalMarks} marks)`,
      req,
    });

    emitRealtimeEvent({
      event: 'quiz_updated',
      roles: ['TEACHER', 'EXAM_CONTROLLER', 'PRINCIPAL', 'INSTITUTION_ADMIN', 'STUDENT', 'PARENT'],
      data: { action: 'QUIZ_CREATED', quizId: quiz._id, status: quiz.status },
    });

    res.status(201).json({
      success: true,
      message: `Quiz "${quiz.title}" (${quiz.questions.length} questions, ${totalMarks} marks) ${quiz.status === 'PUBLISHED' ? 'published' : 'saved as draft'}.`,
      quiz,
    });
  } catch (err) {
    next(err);
  }
};

exports.updateQuizStatus = async (req, res, next) => {
  try {
    const { status } = req.body;
    const quiz = await OnlineQuiz.findById(req.params.id);
    if (!quiz) return res.status(404).json({ success: false, message: 'Quiz not found.' });

    if (status && ['DRAFT', 'PUBLISHED', 'CLOSED'].includes(status)) {
      quiz.status = status;
      if (status === 'PUBLISHED' && !quiz.publishedAt) quiz.publishedAt = new Date();
    }
    await quiz.save();

    emitRealtimeEvent({
      event: 'quiz_updated',
      roles: ['TEACHER', 'EXAM_CONTROLLER', 'PRINCIPAL', 'INSTITUTION_ADMIN', 'STUDENT', 'PARENT'],
      data: { action: 'QUIZ_STATUS_UPDATED', quizId: quiz._id, status: quiz.status },
    });

    res.status(200).json({ success: true, message: `Quiz status updated to ${quiz.status}.`, quiz });
  } catch (err) {
    next(err);
  }
};

exports.submitQuizAttempt = async (req, res, next) => {
  try {
    const { student } = await resolveStudentForUser(req.user);
    if (!student) {
      return res.status(403).json({ success: false, message: 'Only linked students can submit quiz attempts.' });
    }

    const quiz = await OnlineQuiz.findById(req.params.id);
    if (!quiz) return res.status(404).json({ success: false, message: 'Quiz not found.' });
    if (quiz.status !== 'PUBLISHED') {
      return res.status(400).json({ success: false, message: 'This quiz is not currently accepting submissions.' });
    }

    const existing = await QuizAttempt.findOne({ quizId: quiz._id, studentId: student._id });
    if (existing) {
      return res.status(409).json({ success: false, message: 'You have already submitted an attempt for this quiz.', attempt: existing });
    }

    const rawAnswers = Array.isArray(req.body?.answers) ? req.body.answers : [];
    let score = 0;
    const recordedAnswers = quiz.questions.map((q, idx) => {
      const selected = Number(rawAnswers[idx]);
      if (!Number.isNaN(selected) && selected === q.correctOptionIndex) {
        score += Number(q.marks || 1);
      }
      return Number.isNaN(selected) ? -1 : selected;
    });

    const totalMarks = Math.max(1, Number(quiz.totalMarks || 0));
    const percentage = Number(((score / totalMarks) * 100).toFixed(1));
    const passed = score >= Number(quiz.passingMarks || 0);

    const attempt = await QuizAttempt.create({
      quizId: quiz._id,
      studentId: student._id,
      studentName: student.name,
      studentEmail: String(student.email || '').toLowerCase().trim(),
      gradeClass: student.gradeClass || '',
      section: student.section || '',
      answers: recordedAnswers,
      score,
      totalMarks,
      percentage,
      passed,
      submittedAt: new Date(),
      status: 'SUBMITTED',
    });

    emitRealtimeEvent({
      event: 'quiz_updated',
      roles: ['TEACHER', 'EXAM_CONTROLLER', 'PRINCIPAL', 'INSTITUTION_ADMIN'],
      emails: [student.email, student.parentEmail, quiz.createdByEmail].filter(Boolean),
      data: { action: 'ATTEMPT_SUBMITTED', quizId: quiz._id, studentName: student.name, score, totalMarks },
    });

    res.status(201).json({
      success: true,
      message: `Quiz submitted! Scored ${score}/${totalMarks} (${percentage}%).`,
      attempt,
    });
  } catch (err) {
    next(err);
  }
};

exports.getReportCardData = async (req, res, next) => {
  try {
    const role = String(req.user?.role || '').toUpperCase();
    let targetStudent = null;

    if (role === 'STUDENT' || role === 'PARENT') {
      const { student, awaitingApproval } = await resolveStudentForUser(req.user);
      if (role === 'PARENT' && awaitingApproval) {
        return res.status(200).json({
          success: true,
          awaitingApproval: true,
          reportCard: null,
        });
      }
      if (!student) {
        return res.status(200).json({
          success: true,
          awaitingApproval: false,
          reportCard: null,
        });
      }
      targetStudent = student;
    } else {
      targetStudent = await Student.findById(req.params.studentId).lean();
    }

    if (!targetStudent) {
      return res.status(404).json({ success: false, message: 'Student not found for Report Card generation.' });
    }

    const resultQuery = {
      $or: [
        ...(targetStudent.email ? [{ studentEmail: String(targetStudent.email).toLowerCase().trim() }] : []),
        ...(targetStudent.rollNo ? [{ rollNo: String(targetStudent.rollNo).trim(), gradeClass: targetStudent.gradeClass }] : []),
      ],
    };

    const [inst, setting, rawResults, batches, attendanceRecords, quizAttempts, officialCard] = await Promise.all([
      req.institution || (req.tenantId ? await Institution.findById(req.tenantId).lean() : null),
      InstitutionSetting.findOne().lean().catch(() => null),
      resultQuery.$or.length > 0 ? ExamResult.find(resultQuery).sort({ createdAt: -1 }).lean() : Promise.resolve([]),
      ResultPublicationBatch.find({ moderationStatus: 'PUBLISHED' }).lean().catch(() => []),
      Attendance.find({
        $or: [
          { studentId: targetStudent._id },
          ...(targetStudent.email ? [{ studentEmail: String(targetStudent.email).toLowerCase().trim() }] : []),
        ],
      }).lean().catch(() => []),
      QuizAttempt.find({ studentId: targetStudent._id, status: 'SUBMITTED' }).sort({ submittedAt: -1 }).limit(10).lean(),
      OfficialReportCard.findOne({ studentId: targetStudent._id }).lean().catch(() => null),
    ]);

    // For students/parents, only expose ExamResults for published batches (or all if no batches configured yet)
    const publishedKeys = new Set(batches.map((b) => `${b.term}::${b.gradeClass}`));
    const filteredResults =
      (role === 'STUDENT' || role === 'PARENT') && publishedKeys.size > 0
        ? rawResults.filter((r) => publishedKeys.has(`${r.examTerm}::${r.gradeClass}`))
        : rawResults;

    const totalAttendance = attendanceRecords.length;
    const presentAttendance = attendanceRecords.filter((a) => ['Present', 'PRESENT', 'Late', 'LATE'].includes(a.status)).length;
    const attendancePercent =
      totalAttendance > 0
        ? Number(((presentAttendance / totalAttendance) * 100).toFixed(1))
        : targetStudent.attendancePercent ?? null;

    const visibleOfficialCard =
      role === 'STUDENT' || role === 'PARENT'
        ? officialCard && officialCard.confirmed
          ? officialCard
          : null
        : officialCard;

    res.status(200).json({
      success: true,
      reportCard: {
        institution: {
          name: setting?.institutionName || inst?.name || 'Edu Sync Institution',
          code: setting?.institutionCode || inst?.code || '',
          address: setting?.address || inst?.address || '',
          phone: setting?.contactPhone || inst?.phone || '',
          email: setting?.contactEmail || inst?.email || '',
          principalName: setting?.principalName || 'Principal',
          academicYear: setting?.academicYear || '2026-2027',
          logoUrl: setting?.logoUrl || inst?.logoUrl || '',
        },
        student: {
          _id: targetStudent._id,
          name: targetStudent.name,
          studentId: targetStudent.studentId,
          rollNo: targetStudent.rollNo,
          gradeClass: targetStudent.gradeClass,
          section: targetStudent.section,
          parentName: targetStudent.parentName,
        },
        attendance: {
          totalClasses: totalAttendance,
          presentCount: presentAttendance,
          percentage: attendancePercent,
        },
        examResults: filteredResults,
        quizAttempts,
        officialReportCard: visibleOfficialCard,
        generatedAt: new Date().toISOString(),
      },
    });
  } catch (err) {
    next(err);
  }
};

exports.getReportCardsWorkspace = async (req, res, next) => {
  try {
    const role = String(req.user?.role || '').toUpperCase();
    if (role === 'STUDENT' || role === 'PARENT') {
      const { student, awaitingApproval } = await resolveStudentForUser(req.user);
      if (!student || (role === 'PARENT' && awaitingApproval)) {
        return res.status(200).json({
          success: true,
          awaitingApproval: Boolean(awaitingApproval),
          student: null,
          reportCard: null,
          subjectColumns: [],
        });
      }
      const card = await OfficialReportCard.findOne({ studentId: student._id, confirmed: true }).lean();
      return res.status(200).json({
        success: true,
        awaitingApproval: false,
        student,
        reportCard: card || null,
        subjectColumns: (card?.subjects || []).map((s) => s.name),
      });
    }

    const [students, cards, configuredSubjects] = await Promise.all([
      Student.find({ status: 'Active' })
        .select('_id studentId name rollNo gradeClass section email parentName attendancePercent')
        .sort({ gradeClass: 1, rollNo: 1, name: 1 })
        .lean(),
      OfficialReportCard.find().lean(),
      Subject.find().select('name').sort({ createdAt: 1 }).lean().catch(() => []),
    ]);

    const colSet = new Set();
    for (const c of cards) {
      for (const s of c.subjects || []) {
        if (s?.name && String(s.name).trim()) colSet.add(String(s.name).trim());
      }
    }
    for (const s of configuredSubjects) {
      if (s?.name && String(s.name).trim()) colSet.add(String(s.name).trim());
    }

    res.status(200).json({
      success: true,
      students,
      reportCards: cards,
      subjectColumns: Array.from(colSet),
    });
  } catch (err) {
    next(err);
  }
};

exports.upsertOfficialReportCard = async (req, res, next) => {
  try {
    const { studentId } = req.params;
    const student = await Student.findById(studentId).lean();
    if (!student) {
      return res.status(404).json({ success: false, message: 'Student not found.' });
    }

    const existing = await OfficialReportCard.findOne({ studentId: student._id });
    const rawSubjects = Array.isArray(req.body?.subjects) ? req.body.subjects : existing?.subjects || [];
    const cleanSubjects = [];
    for (const item of rawSubjects) {
      const name = String(item?.name || '').trim();
      if (!name) continue;
      const maxMarks = Math.max(1, Number(item?.maxMarks) || 100);
      const rawMarks = Number(item?.marks ?? 0);
      if (!Number.isFinite(rawMarks) || rawMarks < 0 || rawMarks > maxMarks) {
        return res.status(400).json({
          success: false,
          message: `Marks for "${name}" must be between 0 and ${maxMarks}.`,
        });
      }
      cleanSubjects.push({ name, marks: rawMarks, maxMarks });
    }

    const totalMarks = cleanSubjects.reduce((acc, s) => acc + s.marks, 0);
    const maxTotalMarks = cleanSubjects.reduce((acc, s) => acc + s.maxMarks, 0);
    const percentage = maxTotalMarks > 0 ? Number(((totalMarks / maxTotalMarks) * 100).toFixed(1)) : 0;
    const grade = maxTotalMarks > 0 ? computeGradeLetter(percentage) : '—';

    const examTerm = String(req.body?.examTerm || existing?.examTerm || 'Official Report Card').trim();
    const adminReview =
      req.body?.adminReview !== undefined
        ? String(req.body.adminReview).trim()
        : existing?.adminReview || '';

    const nextConfirmed =
      req.body?.confirm !== undefined ? Boolean(req.body.confirm) : Boolean(existing?.confirmed);

    const updateDoc = {
      studentId: student._id,
      studentName: student.name,
      studentEmail: String(student.email || '').toLowerCase().trim(),
      rollNo: student.rollNo || student.studentId || '',
      gradeClass: student.gradeClass || '',
      section: student.section || '',
      examTerm,
      subjects: cleanSubjects,
      totalMarks,
      maxTotalMarks,
      percentage,
      grade,
      adminReview,
      confirmed: nextConfirmed,
      reviewedBy: nextConfirmed ? req.user?.name || req.user?.email || 'Institution Admin' : existing?.reviewedBy || '',
      reviewedAt: nextConfirmed ? new Date() : existing?.reviewedAt || null,
      institutionId: req.tenantId || req.user?.institutionId || student.institutionId || null,
    };

    const saved = await OfficialReportCard.findOneAndUpdate(
      { studentId: student._id },
      { $set: updateDoc },
      { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
    );

    emitRealtimeEvent({
      event: 'report_card_updated',
      roles: ['INSTITUTION_ADMIN', 'PRINCIPAL', 'TEACHER', 'EXAM_CONTROLLER', 'STUDENT', 'PARENT'],
      emails: [student.email, student.parentEmail].filter(Boolean),
      institutionId: req.tenantId || req.user?.institutionId,
      data: { action: nextConfirmed ? 'REPORT_CARD_CONFIRMED' : 'REPORT_CARD_SAVED', studentId: student._id },
    });

    res.status(200).json({
      success: true,
      message: nextConfirmed
        ? `Official report card confirmed & synced to ${student.name}'s student portal!`
        : `Report card marks saved for ${student.name}.`,
      reportCard: saved,
    });
  } catch (err) {
    next(err);
  }
};

exports.renameReportCardSubjectColumn = async (req, res, next) => {
  try {
    const oldName = String(req.body?.oldName || '').trim();
    const newName = String(req.body?.newName || '').trim();
    if (!oldName || !newName) {
      return res.status(400).json({ success: false, message: 'Current and new subject names are required.' });
    }
    const cards = await OfficialReportCard.find({ 'subjects.name': oldName });
    for (const card of cards) {
      let changed = false;
      card.subjects = card.subjects.map((s) => {
        if (s.name === oldName) {
          changed = true;
          return { name: newName, marks: s.marks, maxMarks: s.maxMarks };
        }
        return s;
      });
      if (changed) await card.save();
    }
    emitRealtimeEvent({
      event: 'report_card_updated',
      roles: ['INSTITUTION_ADMIN', 'PRINCIPAL', 'TEACHER', 'EXAM_CONTROLLER', 'STUDENT', 'PARENT'],
      institutionId: req.tenantId || req.user?.institutionId,
      data: { action: 'SUBJECT_RENAMED', oldName, newName },
    });
    res.status(200).json({ success: true, message: `Subject column "${oldName}" updated to "${newName}".` });
  } catch (err) {
    next(err);
  }
};
