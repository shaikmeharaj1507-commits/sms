const mongoose = require('mongoose');
const Assignment = require('../models/Assignment');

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

exports.createAssignment = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    // Check role: only Teachers, Admins, Principals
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
    res.status(200).json({ success: true, message: 'Assignment deleted successfully' });
  } catch (error) {
    next(error);
  }
};

