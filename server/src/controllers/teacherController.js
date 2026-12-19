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

    const targetInstId = getTenantId(req) || req.user?.institutionId;
    const quota = await checkStaffQuota(targetInstId);
    if (!quota.allowed) {
      return res.status(403).json({
        success: false,
        code: 'STAFF_LIMIT_REACHED',
        quota,
        message: `Faculty/Staff limit reached (${quota.currentStaff}/${quota.staffLimit} under ${quota.planName}). Send a limit extension request to Super Admin.`,
      });
    }

    const normalizedName = String(req.body.name || '').trim();
    const normalizedEmail = String(req.body.email || '').toLowerCase().trim();
    const normalizedPhone = String(req.body.phone || '').trim();
    const normalizedDept = String(req.body.department || '').trim();

    if (!normalizedName || !normalizedEmail || !normalizedPhone || !normalizedDept) {
      return res.status(400).json({
        success: false,
        message: 'Name, email, phone number, and primary subject are required.',
      });
    }

    const existingEmail = await Teacher.findOne({
      email: normalizedEmail,
      ...(targetInstId ? { institutionId: targetInstId } : {}),
    }).select('teacherId');
    if (existingEmail) {
      return res.status(400).json({
        success: false,
        message: `A teacher with email ${normalizedEmail} is already registered (${existingEmail.teacherId}).`,
      });
    }

    let teacherId = String(req.body.teacherId || '').trim();
    if (teacherId) {
      const existingId = await Teacher.findOne({
        teacherId,
        ...(targetInstId ? { institutionId: targetInstId } : {}),
      }).select('_id');
      if (existingId) {
        return res.status(400).json({
          success: false,
          message: `Teacher ID ${teacherId} is already assigned in this institution.`,
        });
      }
    } else {
      const count = await Teacher.countDocuments();
      let candidateNum = 201 + count;
      for (let attempt = 0; attempt < 50; attempt++) {
        const candidate = `TCH-${candidateNum + attempt}`;
        const taken = await Teacher.exists({
          teacherId: candidate,
          ...(targetInstId ? { institutionId: targetInstId } : {}),
        });
        if (!taken) {
          teacherId = candidate;
          break;
        }
      }
      if (!teacherId) {
        teacherId = `TCH-${Date.now().toString().slice(-6)}`;
      }
    }

    const teacher = await Teacher.create({
      ...req.body,
      teacherId,
      name: normalizedName,
      email: normalizedEmail,
      phone: normalizedPhone,
      department: normalizedDept,
      status: req.body.status || 'Active',
      institutionId: targetInstId,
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
