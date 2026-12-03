const mongoose = require('mongoose');
const Student = require('../models/Student');
const User = require('../models/User');
const Attendance = require('../models/Attendance');
const FeeInvoice = require('../models/FeeInvoice');
const FeePayment = require('../models/FeePayment');
const HostelAllocation = require('../models/HostelAllocation');
const { resolveStudentForUser, escapeRegex } = require('../utils/resolveStudentForUser');
const { logAudit } = require('../utils/auditLogger');

const computeStudentAttendanceMap = async (emails) => {
  if (!emails || emails.length === 0) return {};
  const agg = await Attendance.aggregate([
    { $match: { studentEmail: { $in: emails.map((e) => String(e).toLowerCase().trim()) } } },
    {
      $group: {
        _id: '$studentEmail',
        total: { $sum: 1 },
        present: {
          $sum: { $cond: [{ $in: ['$status', ['Present', 'Late']] }, 1, 0] },
        },
      },
    },
  ]);
  const map = {};
  agg.forEach((row) => {
    map[row._id] = row.total > 0 ? Number(((row.present / row.total) * 100).toFixed(1)) : null;
  });
  return map;
};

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

exports.getStudents = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const { search, grade, section, page, limit } = req.query;
    const query = {};

    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { studentId: { $regex: search, $options: 'i' } },
        { rollNo: { $regex: search, $options: 'i' } },
      ];
    }

    if (grade && grade !== 'ALL') {
      const cleanGrade = grade.replace(/-[A-Z]$/i, '').trim();
      query.gradeClass = { $regex: cleanGrade, $options: 'i' };
    }

    if (section && section !== 'ALL') {
      const cleanSection = section.replace(/^Section\s+/i, '').trim();
      query.section = { $regex: `^${cleanSection}$`, $options: 'i' };
    }

    const usePagination = page !== undefined || limit !== undefined;
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 25));

    const total = usePagination ? await Student.countDocuments(query) : null;
    let studentQuery = Student.find(query).sort({ createdAt: -1 });
    if (usePagination) {
      studentQuery = studentQuery.skip((pageNum - 1) * limitNum).limit(limitNum);
    }
    const students = await studentQuery.lean();
    const attMap = await computeStudentAttendanceMap(students.map((s) => s.email).filter(Boolean));
    const enrichedStudents = students.map((s) => {
      const emailKey = (s.email || '').toLowerCase().trim();
      return {
        ...s,
        attendancePercent: Object.prototype.hasOwnProperty.call(attMap, emailKey) ? attMap[emailKey] : null,
      };
    });

    const response = {
      success: true,
      count: enrichedStudents.length,
      students: enrichedStudents,
    };
    if (usePagination) {
      response.pagination = {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum),
      };
    }

    res.status(200).json(response);
  } catch (error) {
    next(error);
  }
};

// Get the authenticated student's or approved parent's linked student profile
exports.getMyProfile = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const { student: resolved, awaitingApproval } = await resolveStudentForUser(req.user);

    if (req.user?.role === 'PARENT') {
      if (awaitingApproval || !resolved) {
        return res.status(200).json({
          success: true,
          awaitingApproval: true,
          student: null,
          message: 'Parent account is pending administrator approval and student linking.',
        });
      }
      const attMap = resolved.email ? await computeStudentAttendanceMap([resolved.email]) : {};
      const studentObj = resolved.toObject ? resolved.toObject() : { ...resolved };
      const emailKey = (studentObj.email || '').toLowerCase().trim();
      studentObj.attendancePercent = Object.prototype.hasOwnProperty.call(attMap, emailKey) ? attMap[emailKey] : null;
      return res.status(200).json({ success: true, awaitingApproval: false, student: studentObj });
    }

    let student = resolved;
    const userEmail = (req.user?.email || '').toLowerCase().trim();
    if (!student && req.user?.role === 'STUDENT') {
      const count = await Student.countDocuments();
      const uniqueSuffix = Date.now().toString().slice(-4);
      student = await Student.create({
        studentId: `STU-${1001 + count}-${uniqueSuffix}`,
        name: req.user.name,
        email: userEmail,
        phone: req.user.phone || '',
        gradeClass: 'Grade 10',
        section: 'A',
        rollNo: `${1040 + count}`,
        parentName: 'Not specified',
        address: '',
        studentType: 'Day Scholar',
        busRoute: '',
        busNumber: '',
        busStop: '',
        hostelBlock: '',
        hostelRoom: '',
        attendancePercent: null,
        status: 'Active',
        institutionId: req.user.institutionId,
      });
    }

    if (!student) {
      return res.status(200).json({ success: true, student: null });
    }

    const attMap = student.email ? await computeStudentAttendanceMap([student.email]) : {};
    const studentObj = student.toObject ? student.toObject() : { ...student };
    const emailKey = (studentObj.email || '').toLowerCase().trim();
    studentObj.attendancePercent = Object.prototype.hasOwnProperty.call(attMap, emailKey) ? attMap[emailKey] : null;

    res.status(200).json({ success: true, student: studentObj });
  } catch (error) {
    next(error);
  }
};

// Update the authenticated student's profile directly
exports.updateMyProfile = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const { student: resolved, awaitingApproval } = await resolveStudentForUser(req.user);
    if (req.user?.role === 'PARENT' && (awaitingApproval || !resolved)) {
      return res.status(403).json({
        success: false,
        message: 'Your parent account must be approved and linked to your child by Administration first.',
      });
    }

    const userEmail = (resolved?.email || req.user?.email || '').toLowerCase().trim();
    const {
      name,
      phone,
      gradeClass,
      section,
      rollNo,
      parentName,
      address,
      studentType,
      busRoute,
      busNumber,
      busStop,
      hostelBlock,
      hostelRoom,
    } = req.body;

    let student = resolved;
    if (!student && req.user?.role === 'STUDENT') {
      const count = await Student.countDocuments();
      const uniqueSuffix = Date.now().toString().slice(-4);
      student = await Student.create({
        studentId: `STU-${1001 + count}-${uniqueSuffix}`,
        name: name || req.user.name,
        email: userEmail,
        phone: phone || req.user.phone || '',
        gradeClass: gradeClass || 'Grade 10',
        section: section || 'A',
        rollNo: rollNo || `${1040 + count}`,
        parentName: parentName || 'Not specified',
        address: address || '',
        studentType: studentType || 'Day Scholar',
        busRoute: busRoute || '',
        busNumber: busNumber || '',
        busStop: busStop || address || '',
        hostelBlock: hostelBlock || '',
        hostelRoom: hostelRoom || '',
        attendancePercent: null,
        status: 'Active',
        institutionId: req.user.institutionId,
      });
    } else if (student) {
      if (name) student.name = name;
      if (phone !== undefined) student.phone = phone;
      if (gradeClass) student.gradeClass = gradeClass;
      if (section) student.section = section;
      if (rollNo) student.rollNo = rollNo;
      if (parentName !== undefined) student.parentName = parentName;
      if (address !== undefined) student.address = address;
      if (studentType) student.studentType = studentType;
      if (busRoute !== undefined) student.busRoute = busRoute;
      if (busNumber !== undefined) student.busNumber = busNumber;
      if (busStop !== undefined) student.busStop = busStop;
      if (hostelBlock !== undefined) student.hostelBlock = hostelBlock;
      if (hostelRoom !== undefined) student.hostelRoom = hostelRoom;

      await student.save();
    }

    if (student && (name || phone)) {
      await User.updateMany(
        { email: { $regex: new RegExp(`^${escapeRegex(student.email)}$`, 'i') } },
        {
          ...(name ? { name } : {}),
          ...(phone ? { phone } : {}),
        }
      ).catch(() => {});
    }

    res.status(200).json({
      success: true,
      message: 'Student profile successfully saved!',
      student,
    });
  } catch (error) {
    next(error);
  }
};

exports.updateStudentById = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const query = mongoose.Types.ObjectId.isValid(req.params.id)
      ? { $or: [{ _id: req.params.id }, { studentId: req.params.id }] }
      : { studentId: req.params.id };

    let student = await Student.findOne(query);
    if (!student) {
      return res.status(404).json({ success: false, message: 'Student record not found.' });
    }

    const oldRoll = student.rollNo;
    const oldEmail = student.email;
    const oldName = student.name;

    const {
      name,
      email,
      phone,
      gradeClass,
      section,
      rollNo,
      parentName,
      parentEmail,
      address,
      studentType,
      busRoute,
      busNumber,
      busStop,
      hostelBlock,
      hostelRoom,
      status,
      attendancePercent,
    } = req.body;

    if (name) student.name = name;
    if (email) student.email = email.toLowerCase().trim();
    if (phone !== undefined) student.phone = phone;
    if (gradeClass) student.gradeClass = gradeClass;
    if (section) student.section = section;
    if (rollNo) student.rollNo = rollNo;
    if (parentName !== undefined) student.parentName = parentName;
    if (parentEmail !== undefined) student.parentEmail = String(parentEmail || '').toLowerCase().trim();
    if (address !== undefined) student.address = address;
    if (studentType) student.studentType = studentType;
    if (busRoute !== undefined) student.busRoute = busRoute;
    if (busNumber !== undefined) student.busNumber = busNumber;
    if (busStop !== undefined) student.busStop = busStop;
    if (hostelBlock !== undefined) student.hostelBlock = hostelBlock;
    if (hostelRoom !== undefined) student.hostelRoom = hostelRoom;
    if (status) student.status = status;
    if (attendancePercent !== undefined) student.attendancePercent = attendancePercent;

    // If Admin assigned a parentEmail, link/approve that Parent User exclusively to this Student
    if (student.parentEmail) {
      const parentAccount = await User.findOne({
        email: { $regex: new RegExp(`^${escapeRegex(student.parentEmail)}$`, 'i') },
      });
      if (parentAccount) {
        parentAccount.role = 'PARENT';
        parentAccount.parentApproved = true;
        parentAccount.isActive = true;
        parentAccount.linkedStudentId = student._id;
        parentAccount.linkedStudentEmail = student.email;
        await parentAccount.save();
        student.parentUserId = parentAccount._id;
      }
    }

    await student.save();

    // Propagate Admin changes to Student User & Linked Parent Users
    await User.updateMany(
      { email: { $regex: new RegExp(`^${escapeRegex(oldEmail)}$`, 'i') } },
      {
        ...(name ? { name } : {}),
        ...(phone ? { phone } : {}),
        ...(email ? { email: student.email } : {}),
      }
    ).catch(() => {});

    await User.updateMany(
      { linkedStudentId: student._id },
      { linkedStudentEmail: student.email }
    ).catch(() => {});

    // Propagate student details to Fee Invoices & Payments so Fee status stays synced for every student
    const feeMatchConditions = [{ studentId: student._id }];
    if (oldRoll) feeMatchConditions.push({ studentRoll: oldRoll });
    if (oldName) feeMatchConditions.push({ studentName: oldName });

    await FeeInvoice.updateMany(
      { $or: feeMatchConditions },
      {
        $set: {
          studentId: student._id,
          studentName: student.name,
          studentRoll: student.rollNo,
          gradeClass: student.gradeClass,
          section: student.section,
        },
      }
    ).catch(() => {});

    await FeePayment.updateMany(
      { $or: feeMatchConditions },
      {
        $set: {
          studentId: student._id,
          studentName: student.name,
          studentRoll: student.rollNo,
          gradeClass: student.gradeClass,
        },
      }
    ).catch(() => {});

    // Propagate hostel details if resident
    if (student.studentType === 'Hostel' && student.hostelBlock) {
      await HostelAllocation.updateMany(
        { $or: [{ studentId: student._id }, { studentRoll: oldRoll || student.rollNo }] },
        {
          $set: {
            studentId: student._id,
            studentName: student.name,
            studentRoll: student.rollNo,
            studentEmail: student.email,
            gradeClass: student.gradeClass,
            section: student.section,
            blockName: student.hostelBlock,
            ...(student.hostelRoom ? { roomNo: student.hostelRoom } : {}),
          },
        }
      ).catch(() => {});
    }

    res.status(200).json({
      success: true,
      message: 'Student record updated and synchronized across portals!',
      student,
    });
  } catch (error) {
    next(error);
  }
};

exports.getStudentById = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const query = mongoose.Types.ObjectId.isValid(req.params.id)
      ? { $or: [{ _id: req.params.id }, { studentId: req.params.id }] }
      : { studentId: req.params.id };

    const student = await Student.findOne(query).lean();

    if (!student) {
      return res.status(404).json({ success: false, message: 'Student not found in MongoDB' });
    }

    const attMap = student.email ? await computeStudentAttendanceMap([student.email]) : {};
    const emailKey = (student.email || '').toLowerCase().trim();
    student.attendancePercent = Object.prototype.hasOwnProperty.call(attMap, emailKey) ? attMap[emailKey] : null;

    res.status(200).json({ success: true, student });
  } catch (error) {
    next(error);
  }
};

exports.createStudent = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const {
      name,
      email,
      gradeClass,
      section,
      rollNo,
      parentName,
      phone,
      address,
      studentType,
      busRoute,
      busNumber,
      busStop,
      hostelBlock,
      hostelRoom,
    } = req.body;

    const count = await Student.countDocuments();
    const studentId = `STU-${1001 + count}-${Date.now().toString().slice(-3)}`;

    const student = await Student.create({
      studentId,
      name,
      email,
      gradeClass: gradeClass || 'Grade 10',
      section: section || 'A',
      rollNo: rollNo || `${1040 + count}`,
      parentName: parentName || 'Not specified',
      phone: phone || '',
      address: address || '',
      studentType: studentType || 'Day Scholar',
      busRoute: busRoute || '',
      busNumber: busNumber || '',
      busStop: busStop || address || '',
      hostelBlock: hostelBlock || '',
      hostelRoom: hostelRoom || '',
      attendancePercent: null,
      status: 'Active',
    });

    await logAudit({
      actor: req.user?.name || 'Admin',
      actorEmail: req.user?.email,
      actorRole: req.user?.role || 'ADMIN',
      action: 'CREATE_STUDENT',
      resource: `${student.studentId} (${student.name})`,
      req,
    });

    res.status(201).json({ success: true, student });
  } catch (error) {
    next(error);
  }
};

exports.deleteStudent = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const query = mongoose.Types.ObjectId.isValid(req.params.id)
      ? { _id: req.params.id }
      : { studentId: req.params.id };

    const student = await Student.findOneAndDelete(query);
    if (!student) {
      return res.status(404).json({ success: false, message: 'Student not found in MongoDB' });
    }
    await logAudit({
      actor: req.user?.name || 'Admin',
      actorEmail: req.user?.email,
      actorRole: req.user?.role || 'ADMIN',
      action: 'DELETE_STUDENT',
      resource: `${student.studentId} (${student.name})`,
      req,
    });
    res.status(200).json({ success: true, message: 'Student deleted successfully from MongoDB Atlas' });
  } catch (error) {
    next(error);
  }
};
