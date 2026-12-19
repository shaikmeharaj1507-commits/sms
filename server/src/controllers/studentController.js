const mongoose = require('mongoose');
const Student = require('../models/Student');
const User = require('../models/User');
const Attendance = require('../models/Attendance');
const FeeInvoice = require('../models/FeeInvoice');
const FeePayment = require('../models/FeePayment');
const HostelAllocation = require('../models/HostelAllocation');
const HostelRoom = require('../models/HostelRoom');
const TeacherAllocation = require('../models/TeacherAllocation');
const { resolveStudentForUser, escapeRegex } = require('../utils/resolveStudentForUser');
const { checkStudentQuota } = require('../middleware/featureMiddleware');
const { isGradeWithinRange, getBoundsForGradeRange } = require('../utils/gradeScope');
const { getTenantId } = require('../utils/tenantScope');
const { logAudit } = require('../utils/auditLogger');
const { emitRealtimeEvent } = require('../utils/realtimeEvents');

const syncStudentAndParentCredentials = async ({
  student,
  studentPassword,
  parentEmail,
  parentPassword,
  institutionId,
}) => {
  const normalizedStudentEmail = String(student.email || '').toLowerCase().trim();
  const normalizedParentEmail = String(parentEmail || student.parentEmail || '').toLowerCase().trim();

  if (normalizedStudentEmail) {
    const existingStuUser = await User.findOne({ email: normalizedStudentEmail }).setOptions({ bypassTenantFilter: true });
    if (existingStuUser) {
      const targetInstId = institutionId || student.institutionId;
      if (
        targetInstId &&
        existingStuUser.institutionId &&
        String(existingStuUser.institutionId) !== String(targetInstId)
      ) {
        const err = new Error(`Student email ${normalizedStudentEmail} is already registered with another institution.`);
        err.statusCode = 400;
        throw err;
      }
      if (existingStuUser.role !== 'STUDENT') {
        const err = new Error(`Student email ${normalizedStudentEmail} already belongs to a ${existingStuUser.role} account.`);
        err.statusCode = 400;
        throw err;
      }
      existingStuUser.name = student.name || existingStuUser.name;
      existingStuUser.phone = student.phone !== undefined ? student.phone : existingStuUser.phone;
      existingStuUser.linkedStudentId = student._id;
      existingStuUser.isActive = true;
      if (studentPassword && String(studentPassword).trim()) {
        if (String(studentPassword).trim().length < 6) {
          const err = new Error('Student portal password must be at least 6 characters.');
          err.statusCode = 400;
          throw err;
        }
        existingStuUser.password = String(studentPassword).trim();
      }
      await existingStuUser.save();
    } else if (studentPassword && String(studentPassword).trim()) {
      if (String(studentPassword).trim().length < 6) {
        const err = new Error('Student portal password must be at least 6 characters.');
        err.statusCode = 400;
        throw err;
      }
      await User.create({
        name: student.name,
        email: normalizedStudentEmail,
        password: String(studentPassword).trim(),
        role: 'STUDENT',
        phone: student.phone || '',
        institutionId: institutionId || student.institutionId || undefined,
        linkedStudentId: student._id,
        parentApproved: true,
        isActive: true,
      });
    }
  }

  if (normalizedParentEmail) {
    const existingParentUser = await User.findOne({ email: normalizedParentEmail }).setOptions({ bypassTenantFilter: true });
    if (existingParentUser) {
      const targetInstId = institutionId || student.institutionId;
      if (
        targetInstId &&
        existingParentUser.institutionId &&
        String(existingParentUser.institutionId) !== String(targetInstId)
      ) {
        const err = new Error(`Parent email ${normalizedParentEmail} is already registered with another institution.`);
        err.statusCode = 400;
        throw err;
      }
      if (existingParentUser.role !== 'PARENT') {
        const err = new Error(`Parent email ${normalizedParentEmail} already belongs to a ${existingParentUser.role} account.`);
        err.statusCode = 400;
        throw err;
      }
      existingParentUser.name = (student.parentName && student.parentName !== 'Not specified' ? student.parentName : existingParentUser.name) || `${student.name} Parent`;
      existingParentUser.role = 'PARENT';
      existingParentUser.parentApproved = true;
      existingParentUser.isActive = true;
      existingParentUser.linkedStudentId = student._id;
      existingParentUser.linkedStudentEmail = normalizedStudentEmail;
      if (parentPassword && String(parentPassword).trim()) {
        if (String(parentPassword).trim().length < 6) {
          const err = new Error('Parent portal password must be at least 6 characters.');
          err.statusCode = 400;
          throw err;
        }
        existingParentUser.password = String(parentPassword).trim();
      }
      await existingParentUser.save();
      student.parentUserId = existingParentUser._id;
      student.parentEmail = normalizedParentEmail;
    } else if (parentPassword && String(parentPassword).trim()) {
      if (String(parentPassword).trim().length < 6) {
        const err = new Error('Parent portal password must be at least 6 characters.');
        err.statusCode = 400;
        throw err;
      }
      const createdParent = await User.create({
        name: (student.parentName && student.parentName !== 'Not specified' ? student.parentName : '') || `${student.name} Guardian`,
        email: normalizedParentEmail,
        password: String(parentPassword).trim(),
        role: 'PARENT',
        phone: student.phone || '',
        institutionId: institutionId || student.institutionId || undefined,
        linkedStudentId: student._id,
        linkedStudentEmail: normalizedStudentEmail,
        parentApproved: true,
        isActive: true,
      });
      student.parentUserId = createdParent._id;
      student.parentEmail = normalizedParentEmail;
    }
  }
};

const syncHostelAllocationForStudent = async (student) => {
  if (student.studentType !== 'Hostel' || !student.hostelBlock) return;
  const existing = await HostelAllocation.findOne({
    $or: [
      { studentId: student._id, status: 'ACTIVE_RESIDENT' },
      ...(student.rollNo ? [{ studentRoll: student.rollNo, status: 'ACTIVE_RESIDENT' }] : []),
    ],
  });

  if (existing) {
    existing.studentId = student._id;
    existing.studentName = student.name;
    existing.studentRoll = student.rollNo || existing.studentRoll;
    existing.studentEmail = student.email || existing.studentEmail;
    existing.gradeClass = student.gradeClass || existing.gradeClass;
    existing.section = student.section || existing.section;
    existing.blockName = student.hostelBlock;
    if (student.hostelRoom) existing.roomNo = student.hostelRoom;
    await existing.save().catch(() => {});
  } else if (student.hostelRoom) {
    await HostelAllocation.create({
      studentId: student._id,
      studentName: student.name,
      studentRoll: student.rollNo || student.studentId,
      studentEmail: student.email || '',
      studentPhone: student.phone || '',
      gradeClass: student.gradeClass || '',
      section: student.section || '',
      blockName: student.hostelBlock.trim(),
      roomNo: student.hostelRoom.trim(),
      bedNo: 'Bed 1',
      checkInDate: new Date().toISOString().split('T')[0],
      guardianName: student.parentName || '',
      guardianPhone: student.phone || '',
      guardianRelation: 'Parent / Guardian',
      status: 'ACTIVE_RESIDENT',
    }).catch(() => {});
    await HostelRoom.findOneAndUpdate(
      { blockName: student.hostelBlock.trim(), roomNo: student.hostelRoom.trim() },
      { $inc: { occupied: 1 } }
    ).catch(() => {});
  }
};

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

    if (req.user?.role === 'TEACHER') {
      const allocations = await TeacherAllocation.find({
        teacherEmail: String(req.user.email || '').toLowerCase().trim(),
        status: 'Active',
      }).select('className section');
      if (!allocations.length) return res.status(200).json({ success: true, count: 0, students: [], pagination: { page: 1, limit: 25, total: 0, totalPages: 0 } });
      const filters = [{ $or: allocations.map(({ className, section: allocatedSection }) => ({ gradeClass: className, section: allocatedSection })) }];
      if (query.$or) filters.push({ $or: query.$or });
      if (query.gradeClass) filters.push({ gradeClass: query.gradeClass });
      if (query.section) filters.push({ section: query.section });
      query.$and = filters;
      delete query.$or;
      delete query.gradeClass;
      delete query.section;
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

    const quota = await checkStudentQuota(getTenantId(req) || req.user?.institutionId);
    const response = {
      success: true,
      count: enrichedStudents.length,
      students: enrichedStudents,
      quota,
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

    const {
      student: resolved,
      awaitingApproval,
      approvalStatus,
      approvalRemark,
      reviewedBy,
    } = await resolveStudentForUser(req.user);

    if (req.user?.role === 'PARENT') {
      if (awaitingApproval || !resolved) {
        return res.status(200).json({
          success: true,
          awaitingApproval: true,
          parentApprovalStatus: approvalStatus || 'PENDING',
          parentApprovalRemark: approvalRemark || '',
          parentReviewedBy: reviewedBy || '',
          student: null,
          message:
            approvalStatus === 'REJECTED'
              ? 'Parent portal visit request was declined by Administration.'
              : 'Parent account is pending Principal & Admin approval and student linking.',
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
      const quota = await checkStudentQuota(req.tenantId || req.user.institutionId);
      if (!quota.allowed) {
        return res.status(403).json({
          success: false,
          code: 'STUDENT_LIMIT_REACHED',
          quota,
          message: `Student capacity reached (${quota.currentStudents}/${quota.studentLimit}). Contact your institution admin to request a limit extension.`,
        });
      }
      const count = await Student.countDocuments();
      const uniqueSuffix = Date.now().toString().slice(-4);
      student = await Student.create({
        studentId: `STU-${1001 + count}-${uniqueSuffix}`,
        name: req.user.name,
        email: userEmail,
        phone: req.user.phone || '',
        gradeClass: '',
        section: '',
        rollNo: '',
        parentName: '',
        address: '',
        studentType: '',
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

    if (req.user?.role !== 'STUDENT') {
      return res.status(403).json({ success: false, message: 'Only the student may edit personal profile details.' });
    }

    const { student: resolved } = await resolveStudentForUser(req.user);

    const userEmail = (resolved?.email || req.user?.email || '').toLowerCase().trim();
    const { name, phone, parentName, address } = req.body;

    let student = resolved;
    if (!student && req.user?.role === 'STUDENT') {
      const quota = await checkStudentQuota(req.tenantId || req.user.institutionId);
      if (!quota.allowed) {
        return res.status(403).json({
          success: false,
          code: 'STUDENT_LIMIT_REACHED',
          quota,
          message: `Student capacity reached (${quota.currentStudents}/${quota.studentLimit}). Contact your institution admin to request a limit extension.`,
        });
      }
      const count = await Student.countDocuments();
      const uniqueSuffix = Date.now().toString().slice(-4);
      student = await Student.create({
        studentId: `STU-${1001 + count}-${uniqueSuffix}`,
        name: name || req.user.name,
        email: userEmail,
        phone: phone || req.user.phone || '',
        gradeClass: '',
        section: '',
        rollNo: '',
        parentName: parentName || '',
        address: address || '',
        studentType: '',
        busRoute: '',
        busNumber: '',
        busStop: '',
        hostelBlock: '',
        hostelRoom: '',
        attendancePercent: null,
        status: 'Active',
        institutionId: req.user.institutionId,
      });
    } else if (student) {
      if (name) student.name = name;
      if (phone !== undefined) student.phone = phone;
      if (parentName !== undefined) student.parentName = parentName;
      if (address !== undefined) student.address = address;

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
      studentPassword,
      password,
      phone,
      gradeClass,
      section,
      rollNo,
      parentName,
      parentEmail,
      parentPassword,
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

    // Sync / provision Student & Parent login credentials (including password updates if provided)
    try {
      await syncStudentAndParentCredentials({
        student,
        studentPassword: studentPassword || password,
        parentEmail: student.parentEmail,
        parentPassword,
        institutionId: req.user?.institutionId,
      });
    } catch (credErr) {
      return res.status(credErr.statusCode || 400).json({ success: false, message: credErr.message });
    }

    await student.save();

    // Propagate Admin changes to old email Student User & Linked Parent Users
    if (oldEmail && oldEmail !== student.email) {
      await User.updateMany(
        { email: { $regex: new RegExp(`^${escapeRegex(oldEmail)}$`, 'i') }, role: 'STUDENT' },
        {
          ...(name ? { name } : {}),
          ...(phone ? { phone } : {}),
          email: student.email,
        }
      ).catch(() => {});
    }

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
    await syncHostelAllocationForStudent(student);

    emitRealtimeEvent({
      event: 'student_updated',
      roles: ['ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'TEACHER', 'WARDEN', 'ACCOUNTANT'],
      emails: [student.email, student.parentEmail, oldEmail],
      data: { studentId: student._id, studentType: student.studentType },
    });

    res.status(200).json({
      success: true,
      message: 'Student record and portal credentials updated and synchronized across roles!',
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

    if (req.user?.role === 'STUDENT' || req.user?.role === 'PARENT') {
      const { student: ownStudent, awaitingApproval } = await resolveStudentForUser(req.user);
      if ((req.user.role === 'PARENT' && awaitingApproval) || !ownStudent || String(ownStudent._id) !== String(student._id)) {
        return res.status(403).json({ success: false, message: 'Access denied: you may only view your own student profile.' });
      }
    }
    if (req.user?.role === 'TEACHER') {
      const assigned = await TeacherAllocation.exists({
        teacherEmail: String(req.user.email || '').toLowerCase().trim(),
        className: student.gradeClass,
        section: student.section,
        status: 'Active',
      });
      if (!assigned) return res.status(403).json({ success: false, message: 'You may only view profiles for students in your assigned classes.' });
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
      studentPassword,
      password,
      gradeClass,
      section,
      rollNo,
      parentName,
      parentEmail,
      parentPassword,
      phone,
      address,
      studentType,
      busRoute,
      busNumber,
      busStop,
      hostelBlock,
      hostelRoom,
    } = req.body;

    const normalizedStudentName = String(name || '').trim();
    const normalizedStudentEmail = String(email || '').toLowerCase().trim();
    const normalizedParentEmail = String(parentEmail || '').toLowerCase().trim();
    const stuPass = String(studentPassword || password || '').trim();
    const parPass = String(parentPassword || '').trim();

    if (!normalizedStudentName) {
      return res.status(400).json({ success: false, message: 'Student full name is required.' });
    }
    if (!normalizedStudentEmail) {
      return res.status(400).json({ success: false, message: 'Student login email is required.' });
    }
    if (stuPass && stuPass.length < 6) {
      return res.status(400).json({ success: false, message: 'Student portal password must be at least 6 characters.' });
    }
    if (normalizedParentEmail && parPass && parPass.length < 6) {
      return res.status(400).json({ success: false, message: 'Parent portal password must be at least 6 characters.' });
    }

    const targetInstId = getTenantId(req) || req.user?.institutionId;

    // Validate email uniqueness against existing students and non-matching roles before creating student
    if (normalizedStudentEmail) {
      const existingStudentInTenant = await Student.findOne({
        email: normalizedStudentEmail,
        ...(targetInstId ? { institutionId: targetInstId } : {}),
      });
      if (existingStudentInTenant) {
        return res.status(400).json({
          success: false,
          message: `A student with email ${normalizedStudentEmail} already exists (${existingStudentInTenant.studentId}).`,
        });
      }
      const clashStu = await User.findOne({ email: normalizedStudentEmail }).setOptions({ bypassTenantFilter: true });
      if (clashStu && clashStu.role !== 'STUDENT') {
        return res.status(400).json({ success: false, message: `Email ${normalizedStudentEmail} is already used by a ${clashStu.role} account.` });
      }
      if (clashStu && clashStu.institutionId && targetInstId && String(clashStu.institutionId) !== String(targetInstId)) {
        return res.status(400).json({ success: false, message: `Email ${normalizedStudentEmail} is already registered with another institution.` });
      }
    }
    if (normalizedParentEmail) {
      const clashPar = await User.findOne({ email: normalizedParentEmail }).setOptions({ bypassTenantFilter: true });
      if (clashPar && clashPar.role !== 'PARENT') {
        return res.status(400).json({ success: false, message: `Parent email ${normalizedParentEmail} is already used by a ${clashPar.role} account.` });
      }
      if (clashPar && clashPar.institutionId && targetInstId && String(clashPar.institutionId) !== String(targetInstId)) {
        return res.status(400).json({ success: false, message: `Parent email ${normalizedParentEmail} is already registered with another institution.` });
      }
    }

    const quota = await checkStudentQuota(targetInstId);
    if (!quota.allowed) {
      return res.status(403).json({
        success: false,
        code: 'STUDENT_LIMIT_REACHED',
        quota,
        message: `Student enrollment limit reached (${quota.currentStudents}/${quota.studentLimit} under ${quota.planName}). Please send a limit extension request to Platform Super Admin.`,
      });
    }

    if (gradeClass && req.institution?.gradeRange && !isGradeWithinRange(gradeClass, req.institution.gradeRange)) {
      const bounds = getBoundsForGradeRange(req.institution.gradeRange);
      return res.status(400).json({
        success: false,
        message: `Grade '${gradeClass}' is outside your institution's configured ${bounds.label} (${bounds.min} to ${bounds.max}).`,
      });
    }

    const count = await Student.countDocuments();
    const studentId = `STU-${1001 + count}-${Date.now().toString().slice(-3)}`;

    const student = await Student.create({
      studentId,
      name: normalizedStudentName,
      email: normalizedStudentEmail,
      gradeClass: gradeClass || '',
      section: section || '',
      rollNo: rollNo || '',
      parentName: parentName || '',
      parentEmail: normalizedParentEmail,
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
      institutionId: targetInstId,
    });

    try {
      await syncStudentAndParentCredentials({
        student,
        studentPassword: stuPass,
        parentEmail: normalizedParentEmail,
        parentPassword: parPass,
        institutionId: targetInstId,
      });
      await student.save();
    } catch (credErr) {
      await Student.deleteOne({ _id: student._id }).catch(() => {});
      throw credErr;
    }

    await syncHostelAllocationForStudent(student);

    await logAudit({
      actor: req.user?.name || 'Admin',
      actorEmail: req.user?.email,
      actorRole: req.user?.role || 'ADMIN',
      action: 'CREATE_STUDENT',
      resource: `${student.studentId} (${student.name})`,
      req,
    });

    emitRealtimeEvent({
      event: 'student_updated',
      institutionId: targetInstId,
      roles: ['ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'TEACHER', 'WARDEN', 'ACCOUNTANT'],
      emails: [student.email, student.parentEmail],
      data: { studentId: student._id, studentType: student.studentType, created: true },
    });

    res.status(201).json({
      success: true,
      message: 'Student enrolled and portal login credentials provisioned!',
      student,
    });
  } catch (error) {
    next(error);
  }
};

exports.getStudentByRollLookup = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;
    const rawRoll = String(req.query.rollNo || req.query.q || '').trim();
    if (!rawRoll) {
      return res.status(400).json({ success: false, message: 'Roll number is required.' });
    }

    const rollRegex = new RegExp(`^${escapeRegex(rawRoll)}$`, 'i');
    const student = await Student.findOne({
      $or: [{ rollNo: rollRegex }, { studentId: rollRegex }],
    }).lean();

    if (!student) {
      return res.status(404).json({ success: false, message: `No student found for roll number "${rawRoll}".` });
    }

    const allocation = await HostelAllocation.findOne({
      studentId: student._id,
      status: 'Active',
    })
      .select('blockName roomNo bedNo')
      .lean()
      .catch(() => null);

    res.status(200).json({
      success: true,
      student: {
        ...student,
        hostelBlock: allocation?.blockName || student.hostelBlock || '',
        hostelRoom: allocation?.roomNo || student.hostelRoom || '',
        bedNo: allocation?.bedNo || '',
      },
    });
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
