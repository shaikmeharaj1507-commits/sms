const mongoose = require('mongoose');
const Assignment = require('../models/Assignment');
const AssignmentSubmission = require('../models/AssignmentSubmission');
const Student = require('../models/Student');
const TeacherAllocation = require('../models/TeacherAllocation');
const { resolveStudentForUser } = require('../utils/resolveStudentForUser');
const { logAudit } = require('../utils/auditLogger');

const ADMIN_ROLES = ['SUPER_ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL'];

const checkDbConnection = (res) => {
  if (mongoose.connection.readyState !== 1) {
    res.status(503).json({
      success: false,
      message: 'Database is currently disconnected.',
    });
    return false;
  }
  return true;
};

const teacherAssignedToClass = async (req, gradeClass, section) => {
  if (req.user?.role !== 'TEACHER') return true;
  return Boolean(await TeacherAllocation.exists({
    teacherEmail: String(req.user.email || '').toLowerCase().trim(),
    className: String(gradeClass || '').trim(),
    section: String(section || '').trim(),
    status: 'Active',
  }));
};

exports.getAssignments = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const { gradeClass, section, status } = req.query;
    const query = {};

    if (req.user?.role === 'STUDENT' || req.user?.role === 'PARENT') {
      const { student, awaitingApproval } = await resolveStudentForUser(req.user);
      if (!student || (req.user.role === 'PARENT' && awaitingApproval)) {
        return res.status(200).json({ success: true, count: 0, assignments: [] });
      }
      query.gradeClass = student.gradeClass;
      query.section = student.section;
      query.status = 'Active';
    } else if (req.user?.role === 'TEACHER') {
      const allocations = await TeacherAllocation.find({
        teacherEmail: String(req.user.email || '').toLowerCase().trim(),
        status: 'Active',
      }).select('className section');
      query.$or = allocations.map(({ className, section }) => ({ gradeClass: className, section }));
      if (!allocations.length) return res.status(200).json({ success: true, count: 0, assignments: [] });
    } else if (!ADMIN_ROLES.includes(req.user?.role)) {
      return res.status(403).json({ success: false, message: 'You are not authorized to view assignments.' });
    }

    if (ADMIN_ROLES.includes(req.user?.role)) {
      if (gradeClass && gradeClass !== 'ALL') query.gradeClass = gradeClass;
      if (section && section !== 'ALL') query.section = section;
      if (status && status !== 'ALL') query.status = status;
    }

    const assignments = await Assignment.find(query).sort({ deadline: 1, createdAt: -1 });
    res.status(200).json({ success: true, count: assignments.length, assignments });
  } catch (error) {
    next(error);
  }
};

exports.getAssignmentById = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const assignment = await Assignment.findById(req.params.id);
    if (!assignment) {
      return res.status(404).json({ success: false, message: 'Assignment not found.' });
    }

    if (req.user?.role === 'STUDENT' || req.user?.role === 'PARENT') {
      const { student, awaitingApproval } = await resolveStudentForUser(req.user);
      if (!student || (req.user.role === 'PARENT' && awaitingApproval) || student.gradeClass !== assignment.gradeClass || student.section !== assignment.section) {
        return res.status(403).json({ success: false, message: 'This assignment is not available to your student account.' });
      }
    }

    let submissions = [];
    if (ADMIN_ROLES.includes(req.user?.role)) {
      submissions = await AssignmentSubmission.find({ assignmentId: assignment._id }).sort({ createdAt: -1 });
    } else if (req.user?.role === 'TEACHER') {
      if (String(assignment.teacherEmail || '').toLowerCase() !== String(req.user.email || '').toLowerCase()) {
        return res.status(403).json({ success: false, message: 'You may only review submissions for assignments you created.' });
      }
      submissions = await AssignmentSubmission.find({ assignmentId: assignment._id }).sort({ createdAt: -1 });
    } else if (req.user?.role === 'STUDENT' || req.user?.role === 'PARENT') {
      const { student, awaitingApproval } = await resolveStudentForUser(req.user);
      if (student && !(req.user.role === 'PARENT' && awaitingApproval)) {
        submissions = await AssignmentSubmission.find({ assignmentId: assignment._id, studentEmail: student.email }).sort({ createdAt: -1 });
      }
    } else {
      return res.status(403).json({ success: false, message: 'You are not authorized to view this assignment.' });
    }
    res.status(200).json({ success: true, assignment, submissions });
  } catch (error) {
    next(error);
  }
};

exports.getMySubmissions = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    if (!['STUDENT', 'PARENT'].includes(req.user?.role)) {
      return res.status(403).json({ success: false, message: 'Only students and linked parents can view student submissions.' });
    }

    const { student, awaitingApproval } = await resolveStudentForUser(req.user);
    if (!student || (req.user.role === 'PARENT' && awaitingApproval)) {
      return res.status(200).json({ success: true, submissions: [] });
    }
    const studentEmail = String(student.email || '').toLowerCase().trim();
    if (!studentEmail) {
      return res.status(200).json({ success: true, submissions: [] });
    }
    if (!['STUDENT', 'PARENT'].includes(req.user?.role)) {
      return res.status(403).json({ success: false, message: 'Only students and linked parents can view student submissions.' });
    }

    const submissions = await AssignmentSubmission.find({ studentEmail }).sort({ createdAt: -1 });
    res.status(200).json({ success: true, count: submissions.length, submissions });
  } catch (error) {
    next(error);
  }
};

exports.submitAssignment = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const assignmentId = req.params.id;
    const assignment = await Assignment.findById(assignmentId);
    if (!assignment) {
      return res.status(404).json({ success: false, message: 'Assignment not found.' });
    }

    if (req.user?.role !== 'STUDENT') {
      return res.status(403).json({ success: false, message: 'Only the assigned student can submit this assignment.' });
    }
    if (assignment.status !== 'Active') {
      return res.status(400).json({ success: false, message: 'This assignment is not accepting submissions.' });
    }
    const student = await Student.findOne({ email: String(req.user.email || '').toLowerCase().trim() });
    if (!student || student.gradeClass !== assignment.gradeClass || student.section !== assignment.section) {
      return res.status(403).json({ success: false, message: 'This assignment is not assigned to your class and section.' });
    }
    if (assignment.deadline && new Date(assignment.deadline).getTime() < Date.now()) {
      return res.status(400).json({ success: false, message: 'The submission deadline has passed.' });
    }

    const studentEmail = (req.user?.studentEmail || req.user?.email || '').toLowerCase().trim();
    const { fileName, notes } = req.body;
    const submission = await AssignmentSubmission.findOneAndUpdate(
      { assignmentId, studentEmail },
      {
        assignmentId,
        studentId: student?.studentId || '',
        studentName: student?.name || req.user?.name || 'Student',
        studentEmail,
        rollNo: student?.rollNo || 'N/A',
        fileName: fileName || `${(student?.name || req.user?.name || 'Student').replace(/\s+/g, '_')}_Submission.pdf`,
        notes: notes || '',
        maxScore: assignment.totalPoints || 100,
        status: 'PENDING_REVIEW',
        submittedAt: new Date().toLocaleString(),
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    await logAudit({
      actor: student?.name || req.user?.name || 'Student',
      actorEmail: studentEmail,
      actorRole: req.user?.role || 'STUDENT',
      action: 'SUBMIT_ASSIGNMENT',
      resource: `${assignment.title} (${assignment.subject})`,
      req,
    });

    res.status(201).json({
      success: true,
      message: 'Assignment submitted successfully!',
      submission,
    });
  } catch (error) {
    next(error);
  }
};

exports.gradeSubmission = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const { score, feedback } = req.body;
    if (score === undefined || score === null || score === '') {
      return res.status(400).json({ success: false, message: 'A score is required.' });
    }
    const submissionForCheck = await AssignmentSubmission.findById(req.params.submissionId);
    if (!submissionForCheck) return res.status(404).json({ success: false, message: 'Submission record not found.' });
    const assignmentForGrade = await Assignment.findById(submissionForCheck.assignmentId);
    if (!assignmentForGrade) return res.status(404).json({ success: false, message: 'Assignment not found.' });
    if (req.user?.role === 'TEACHER' && String(assignmentForGrade.teacherEmail || '').toLowerCase() !== String(req.user.email || '').toLowerCase()) {
      return res.status(403).json({ success: false, message: 'You may only grade submissions for assignments you created.' });
    }
    const numericScore = Number(score);
    if (!Number.isFinite(numericScore) || numericScore < 0 || numericScore > Number(assignmentForGrade.totalPoints || 100)) {
      return res.status(400).json({ success: false, message: `Score must be between 0 and ${Number(assignmentForGrade.totalPoints || 100)}.` });
    }
    const submission = await AssignmentSubmission.findByIdAndUpdate(
      req.params.submissionId,
      {
        score: numericScore,
        feedback: feedback || '',
        status: 'GRADED',
      },
      { new: true }
    );

    if (!submission) {
      return res.status(404).json({ success: false, message: 'Submission record not found.' });
    }

    await logAudit({
      actor: req.user?.name || 'Faculty',
      actorEmail: req.user?.email,
      actorRole: req.user?.role,
      action: 'GRADE_ASSIGNMENT_SUBMISSION',
      resource: `${submission.studentName} - ${assignmentForGrade.title} (${numericScore}/${assignmentForGrade.totalPoints || 100})`,
      req,
    });

    res.status(200).json({
      success: true,
      message: 'Submission graded and published!',
      submission,
    });
  } catch (error) {
    next(error);
  }
};

exports.createAssignment = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    if (req.user && req.user.role === 'STUDENT') {
      return res.status(403).json({
        success: false,
        message: 'Students are not authorized to create assignments. Only teachers and administrators can post assignments.',
      });
    }

    const { title, subject, gradeClass, section, deadline, totalPoints, description } = req.body;

    if (!title || !subject || !gradeClass || !deadline) {
      return res.status(400).json({ success: false, message: 'Title, subject, class, and deadline are required' });
    }
    if (!Number.isFinite(new Date(deadline).getTime()) || (totalPoints !== undefined && (!Number.isFinite(Number(totalPoints)) || Number(totalPoints) <= 0))) {
      return res.status(400).json({ success: false, message: 'Provide a valid deadline and a positive total score.' });
    }
    if (!await teacherAssignedToClass(req, gradeClass, section || 'A')) {
      return res.status(403).json({ success: false, message: 'You may only create assignments for your assigned classes.' });
    }

    const teacherName = req.user ? req.user.name : 'Teacher';
    const teacherEmail = req.user?.email || '';

    const assignment = await Assignment.create({
      title,
      subject,
      gradeClass,
      section: section || 'A',
      deadline,
      totalPoints: totalPoints || 100,
      description: description || '',
      teacherName,
      teacherEmail,
      status: 'Active',
      institutionId: req.user?.institutionId,
    });

    await logAudit({
      actor: teacherName,
      actorEmail: teacherEmail,
      actorRole: req.user?.role || 'TEACHER',
      action: 'CREATE_ASSIGNMENT',
      resource: `${assignment.title} (${assignment.gradeClass}-${assignment.section})`,
      req,
    });

    res.status(201).json({
      success: true,
      message: 'Assignment successfully published!',
      assignment,
    });
  } catch (error) {
    next(error);
  }
};

exports.deleteAssignment = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    if (req.user && req.user.role === 'STUDENT') {
      return res.status(403).json({ success: false, message: 'Students are not authorized to delete assignments' });
    }

    const assignment = await Assignment.findById(req.params.id);
    if (!assignment) {
      return res.status(404).json({ success: false, message: 'Assignment not found' });
    }
    if (req.user?.role === 'TEACHER' && String(assignment.teacherEmail || '').toLowerCase() !== String(req.user.email || '').toLowerCase()) {
      return res.status(403).json({ success: false, message: 'You may only delete assignments you created.' });
    }
    await Assignment.deleteOne({ _id: assignment._id });
    await AssignmentSubmission.deleteMany({ assignmentId: req.params.id });
    res.status(200).json({ success: true, message: 'Assignment deleted successfully' });
  } catch (error) {
    next(error);
  }
};
