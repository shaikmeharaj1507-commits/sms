const mongoose = require('mongoose');
const Assignment = require('../models/Assignment');
const AssignmentSubmission = require('../models/AssignmentSubmission');
const Student = require('../models/Student');
const { logAudit } = require('../utils/auditLogger');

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

exports.getAssignments = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const { gradeClass, section, status } = req.query;
    const query = {};

    if (gradeClass && gradeClass !== 'ALL') query.gradeClass = gradeClass;
    if (section && section !== 'ALL') query.section = section;
    if (status && status !== 'ALL') query.status = status;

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

    const submissions = await AssignmentSubmission.find({ assignmentId: assignment._id }).sort({ createdAt: -1 });
    res.status(200).json({ success: true, assignment, submissions });
  } catch (error) {
    next(error);
  }
};

exports.getMySubmissions = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const studentEmail = (req.user?.studentEmail || req.user?.email || '').toLowerCase().trim();
    if (!studentEmail) {
      return res.status(200).json({ success: true, submissions: [] });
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

    const studentEmail = (req.user?.studentEmail || req.user?.email || '').toLowerCase().trim();
    const student = await Student.findOne({ email: studentEmail });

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
    const submission = await AssignmentSubmission.findByIdAndUpdate(
      req.params.submissionId,
      {
        score: Number(score),
        feedback: feedback || '',
        status: 'GRADED',
      },
      { new: true }
    );

    if (!submission) {
      return res.status(404).json({ success: false, message: 'Submission record not found.' });
    }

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

    const assignment = await Assignment.findByIdAndDelete(req.params.id);
    if (!assignment) {
      return res.status(404).json({ success: false, message: 'Assignment not found' });
    }
    await AssignmentSubmission.deleteMany({ assignmentId: req.params.id });
    res.status(200).json({ success: true, message: 'Assignment deleted successfully' });
  } catch (error) {
    next(error);
  }
};
