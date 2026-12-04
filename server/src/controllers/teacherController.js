const mongoose = require('mongoose');
const Teacher = require('../models/Teacher');
const { checkStaffQuota } = require('../middleware/featureMiddleware');
const { getTenantId } = require('../utils/tenantScope');

const checkDbConnection = (res) => {
  if (mongoose.connection.readyState !== 1) {
    res.status(503).json({
      success: false,
      message: 'Database is currently disconnected. Please check database connection.',
    });
    return false;
  }
  return true;
};

exports.getTeachers = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const teachers = await Teacher.find().sort({ createdAt: -1 });
    res.status(200).json({ success: true, count: teachers.length, teachers });
  } catch (error) {
    next(error);
  }
};

exports.createTeacher = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const quota = await checkStaffQuota(getTenantId(req) || req.user?.institutionId);
    if (!quota.allowed) {
      return res.status(403).json({
        success: false,
        code: 'STAFF_LIMIT_REACHED',
        quota,
        message: `Faculty/Staff limit reached (${quota.currentStaff}/${quota.staffLimit} under ${quota.planName}). Send a limit extension request to Super Admin.`,
      });
    }

    const count = await Teacher.countDocuments();
    const teacherId = req.body.teacherId || `TCH-${201 + count}`;
    const teacher = await Teacher.create({
      ...req.body,
      teacherId,
      status: req.body.status || 'Active',
    });
    res.status(201).json({ success: true, teacher });
  } catch (error) {
    next(error);
  }
};

exports.getTeacherById = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const query = mongoose.Types.ObjectId.isValid(req.params.id)
      ? { $or: [{ _id: req.params.id }, { teacherId: req.params.id }] }
      : { teacherId: req.params.id };

    const teacher = await Teacher.findOne(query);
    if (!teacher) {
      return res.status(404).json({ success: false, message: 'Teacher not found in MongoDB' });
    }
    res.status(200).json({ success: true, teacher });
  } catch (error) {
    next(error);
  }
};

exports.deleteTeacher = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const query = mongoose.Types.ObjectId.isValid(req.params.id)
      ? { _id: req.params.id }
      : { teacherId: req.params.id };

    const teacher = await Teacher.findOneAndDelete(query);
    if (!teacher) {
      return res.status(404).json({ success: false, message: 'Teacher not found in MongoDB' });
    }
    res.status(200).json({ success: true, message: 'Teacher removed successfully from MongoDB Atlas' });
  } catch (error) {
    next(error);
  }
};
