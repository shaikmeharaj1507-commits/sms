const mongoose = require('mongoose');
const LeaveRequest = require('../models/LeaveRequest');
const AcademicClass = require('../models/AcademicClass');
const HostelAllocation = require('../models/HostelAllocation');
const HostelRoom = require('../models/HostelRoom');
const Student = require('../models/Student');
const User = require('../models/User');
const { resolveStudentForUser } = require('../utils/resolveStudentForUser');
const { emitRealtimeEvent } = require('../utils/realtimeEvents');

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

const normalizeGrade = (val) =>
  String(val || '')
    .toLowerCase()
    .replace(/^(grade|class)\s+/i, '')
    .replace(/-[a-z0-9]+$/i, '')
    .trim();

const normalizeSection = (val) =>
  String(val || '')
    .toLowerCase()
    .replace(/^section\s+/i, '')
    .trim();

const findClassTeachersForStudent = async (student) => {
  if (!student || !student.gradeClass) return [];
  const stuGrade = normalizeGrade(student.gradeClass);
  const stuSection = normalizeSection(student.section);
  const classRows = await AcademicClass.find().lean();
  const assignedClass = classRows.find((row) =>
    normalizeGrade(row.grade) === stuGrade && normalizeSection(row.section) === stuSection
  );
  const teacherAssignment = String(assignedClass?.classTeacher || '').trim();
  if (!teacherAssignment || /^unassigned$/i.test(teacherAssignment)) return [];

  const exactName = new RegExp(`^${teacherAssignment.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
  let matches;
  if (teacherAssignment.includes('@')) {
    matches = await User.find({ role: 'TEACHER', isActive: true, email: exactName }).select('name email').limit(2).lean();
  } else {
    matches = await User.find({ role: 'TEACHER', isActive: true, name: exactName }).select('name email').limit(2).lean();
  }
  if (matches.length !== 1 || !matches[0].email) return [];
  return [{
    teacherEmail: String(matches[0].email).toLowerCase().trim(),
    teacherName: matches[0].name,
    subject: 'Class Teacher',
    className: assignedClass.grade,
    section: assignedClass.section,
  }];
};

const findAssignedWardenForStudent = async (student) => {
  if (!student || student.studentType !== 'Hostel') return null;
  const allocation = await HostelAllocation.findOne({
    $or: [
      ...(student._id ? [{ studentId: student._id }] : []),
      ...(student.rollNo ? [{ studentRoll: student.rollNo }] : []),
      ...(student.email ? [{ studentEmail: String(student.email).toLowerCase().trim() }] : []),
    ],
    status: 'ACTIVE_RESIDENT',
  }).lean();
  const blockName = allocation?.blockName || student.hostelBlock;
  const roomNo = allocation?.roomNo || student.hostelRoom;
  if (!blockName) return null;

  const room = await HostelRoom.findOne({
    blockName: { $regex: `^${String(blockName).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' },
    ...(roomNo ? { roomNo: { $regex: `^${String(roomNo).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' } } : {}),
  }).lean();
  if (!room) return null;

  const email = String(room.wardenEmail || '').toLowerCase().trim();
  if (email) {
    const warden = await User.findOne({ role: 'WARDEN', isActive: true, email }).select('name email').lean();
    return warden?.email ? { wardenEmail: warden.email.toLowerCase(), wardenName: warden.name } : null;
  }

  const name = String(room.wardenName || '').trim();
  if (!name) return null;
  const exactName = new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
  const wardens = await User.find({ role: 'WARDEN', isActive: true, name: exactName }).select('name email').limit(2).lean();
  return wardens.length === 1 && wardens[0].email
    ? { wardenEmail: wardens[0].email.toLowerCase().trim(), wardenName: wardens[0].name }
    : null;
};

const canUserReviewLeave = async (user, leave) => {
  const userRole = String(user?.role || '').toUpperCase().trim();
  const userEmail = String(user?.email || '').toLowerCase().trim();
  const targets = Array.isArray(leave.targetRoles) && leave.targetRoles.length > 0
    ? leave.targetRoles.map((r) => String(r).toUpperCase().trim())
    : null;

  if (userRole === 'SUPER_ADMIN') return true;

  if (userRole === 'PRINCIPAL') {
    return !targets || targets.includes('PRINCIPAL');
  }

  if (userRole === 'INSTITUTION_ADMIN' || userRole === 'ADMIN') {
    if (!targets) return leave.role !== 'STUDENT';
    return targets.includes('INSTITUTION_ADMIN') || targets.includes('ADMIN');
  }

  if (userRole === 'WARDEN') {
    return leave.role === 'STUDENT' && targets?.includes('WARDEN') &&
      leave.studentType === 'Hostel' &&
      String(leave.assignedWardenEmail || '').toLowerCase().trim() === userEmail;
  }

  if (userRole === 'TEACHER') {
    if (leave.role !== 'STUDENT' || !targets || !targets.includes('TEACHER')) return false;
    const assignedList = Array.isArray(leave.assignedTeacherEmails)
      ? leave.assignedTeacherEmails.map((e) => String(e).toLowerCase().trim())
      : [];
    if (leave.assignedTeacherEmail && String(leave.assignedTeacherEmail).toLowerCase().trim() === userEmail) {
      return true;
    }
    if (assignedList.includes(userEmail)) {
      return true;
    }
    // Legacy requests without a stored teacher email still resolve to the designated class teacher.
    if (!leave.assignedTeacherEmail && assignedList.length === 0 && leave.gradeClass) {
      const designated = await findClassTeachersForStudent(leave);
      return designated.some((teacher) => teacher.teacherEmail === userEmail);
    }
    return false;
  }

  return false;
};

// Get permitted leave submission recipients for current user role
exports.getLeaveRecipients = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const userRole = String(req.user?.role || '').toUpperCase().trim();

    if (userRole === 'STUDENT') {
      const { student } = await resolveStudentForUser(req.user);
      const classTeachers = await findClassTeachersForStudent(student);
      const classTeacher = classTeachers[0] || null;
      const warden = await findAssignedWardenForStudent(student);
      const studentType = student?.studentType === 'Hostel' ? 'Hostel' : student?.studentType === 'Day Scholar' ? 'Day Scholar' : '';
      const options = [];

      if (studentType === 'Hostel') {
        if (warden && classTeacher) {
          options.push({ key: 'WARDEN_AND_TEACHER', label: `${warden.wardenName} & ${classTeacher.teacherName}`, targetRoles: ['WARDEN', 'TEACHER'] });
        }
        if (classTeacher) options.push({ key: 'TEACHER_AND_PRINCIPAL', label: `${classTeacher.teacherName} & Principal`, targetRoles: ['TEACHER', 'PRINCIPAL'] });
        if (warden) {
          options.push({ key: 'WARDEN_AND_PRINCIPAL', label: `${warden.wardenName} & Principal`, targetRoles: ['WARDEN', 'PRINCIPAL'] });
          options.push({ key: 'WARDEN', label: `${warden.wardenName} Only`, targetRoles: ['WARDEN'] });
        }
        if (classTeacher) options.push({ key: 'TEACHER', label: `${classTeacher.teacherName} Only`, targetRoles: ['TEACHER'] });
      } else if (studentType === 'Day Scholar' && classTeacher) {
        options.push({ key: 'TEACHER_AND_PRINCIPAL', label: `${classTeacher.teacherName} & Principal`, targetRoles: ['TEACHER', 'PRINCIPAL'] });
        options.push({ key: 'TEACHER', label: `${classTeacher.teacherName} Only`, targetRoles: ['TEACHER'] });
      }
      options.push({ key: 'PRINCIPAL', label: 'Principal Only', targetRoles: ['PRINCIPAL'] });

      return res.status(200).json({
        success: true,
        applicantRole: 'STUDENT',
        studentType,
        gradeClass: student?.gradeClass || '',
        section: student?.section || '',
        classTeachers,
        assignedWarden: warden,
        options,
      });
    }

    if (userRole === 'TEACHER') {
      return res.status(200).json({
        success: true,
        applicantRole: 'TEACHER',
        options: [
          {
            key: 'PRINCIPAL_AND_ADMIN',
            label: 'Principal & Institution Admin',
            targetRoles: ['PRINCIPAL', 'INSTITUTION_ADMIN'],
          },
          {
            key: 'PRINCIPAL',
            label: 'Principal Only',
            targetRoles: ['PRINCIPAL'],
          },
          {
            key: 'INSTITUTION_ADMIN',
            label: 'Institution Admin Only',
            targetRoles: ['INSTITUTION_ADMIN'],
          },
        ],
      });
    }

    return res.status(200).json({
      success: true,
      applicantRole: userRole,
      options: [
        {
          key: 'PRINCIPAL_AND_ADMIN',
          label: 'Principal & Institution Admin',
          targetRoles: ['PRINCIPAL', 'INSTITUTION_ADMIN'],
        },
        {
          key: 'PRINCIPAL',
          label: 'Principal Only',
          targetRoles: ['PRINCIPAL'],
        },
      ],
    });
  } catch (error) {
    next(error);
  }
};

// Get strictly role-scoped leave requests
exports.getLeaves = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const userRole = String(req.user?.role || '').toUpperCase().trim();
    const userEmail = String(req.user?.email || '').toLowerCase().trim();
    const { email } = req.query;

    if (userRole === 'PARENT') {
      const { student, awaitingApproval } = await resolveStudentForUser(req.user);
      if (awaitingApproval || !student?.email) {
        return res.status(200).json({ success: true, count: 0, leaves: [] });
      }
      const childLeaves = await LeaveRequest.find({ applicantEmail: student.email.toLowerCase().trim() }).sort({ createdAt: -1 });
      return res.status(200).json({ success: true, count: childLeaves.length, leaves: childLeaves });
    }

    if (userRole === 'STUDENT') {
      const myLeaves = await LeaveRequest.find({ applicantEmail: userEmail }).sort({ createdAt: -1 });
      return res.status(200).json({ success: true, count: myLeaves.length, leaves: myLeaves });
    }

    if (userRole === 'SUPER_ADMIN') {
      const filter = email ? { applicantEmail: String(email).toLowerCase().trim() } : {};
      const allLeaves = await LeaveRequest.find(filter).sort({ createdAt: -1 });
      return res.status(200).json({ success: true, count: allLeaves.length, leaves: allLeaves });
    }

    if (userRole === 'PRINCIPAL') {
      const filter = {
        $or: [
          { applicantEmail: userEmail },
          { targetRoles: 'PRINCIPAL' },
          { targetRoles: { $exists: false } },
          { targetRoles: { $size: 0 } },
        ],
      };
      const leaves = await LeaveRequest.find(filter).sort({ createdAt: -1 });
      return res.status(200).json({ success: true, count: leaves.length, leaves });
    }

    if (userRole === 'INSTITUTION_ADMIN' || userRole === 'ADMIN') {
      const filter = {
        $or: [
          { applicantEmail: userEmail },
          { targetRoles: { $in: ['INSTITUTION_ADMIN', 'ADMIN'] } },
          { role: { $ne: 'STUDENT' }, targetRoles: { $exists: false } },
          { role: { $ne: 'STUDENT' }, targetRoles: { $size: 0 } },
        ],
      };
      const leaves = await LeaveRequest.find(filter).sort({ createdAt: -1 });
      return res.status(200).json({ success: true, count: leaves.length, leaves });
    }

    if (userRole === 'WARDEN') {
      const filter = {
        $or: [
          { applicantEmail: userEmail },
          { role: 'STUDENT', studentType: 'Hostel', targetRoles: 'WARDEN', assignedWardenEmail: userEmail },
        ],
      };
      const leaves = await LeaveRequest.find(filter).sort({ createdAt: -1 });
      return res.status(200).json({ success: true, count: leaves.length, leaves });
    }

    if (userRole === 'TEACHER') {
      const candidateLeaves = await LeaveRequest.find({
        $or: [
          { applicantEmail: userEmail },
          { role: 'STUDENT', targetRoles: 'TEACHER' },
        ],
      }).sort({ createdAt: -1 });

      const isAssignedTeacher = await Promise.all(candidateLeaves.map(async (l) => {
        if (String(l.applicantEmail || '').toLowerCase().trim() === userEmail) return true;
        if (l.role !== 'STUDENT') return false;
        const assignedList = Array.isArray(l.assignedTeacherEmails)
          ? l.assignedTeacherEmails.map((e) => String(e).toLowerCase().trim())
          : [];
        if (l.assignedTeacherEmail && String(l.assignedTeacherEmail).toLowerCase().trim() === userEmail) {
          return true;
        }
        if (assignedList.includes(userEmail)) {
          return true;
        }
        // Only legacy requests without a pinned teacher can use the official class teacher assignment.
        if (!l.assignedTeacherEmail && assignedList.length === 0 && l.gradeClass) {
          const designated = await findClassTeachersForStudent(l);
          return designated.some((teacher) => teacher.teacherEmail === userEmail);
        }
        return false;
      }));
      const scopedLeaves = candidateLeaves.filter((_, index) => isAssignedTeacher[index]);

      return res.status(200).json({ success: true, count: scopedLeaves.length, leaves: scopedLeaves });
    }

    // Any other staff role (Accountant, Librarian) sees only their own leaves
    const ownLeaves = await LeaveRequest.find({ applicantEmail: userEmail }).sort({ createdAt: -1 });
    res.status(200).json({
      success: true,
      count: ownLeaves.length,
      leaves: ownLeaves,
    });
  } catch (error) {
    next(error);
  }
};

// Apply for leave with strict server-enforced recipient routing
exports.applyForLeave = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const {
      leaveType,
      fromDate,
      toDate,
      reason,
      substitute = 'N/A',
      recipientKey,
      selectedTeacherEmail,
      studentId,
      applicantName: reqName,
      applicantEmail: reqEmail,
    } = req.body;

    if (!leaveType || !fromDate || !toDate || !reason) {
      return res.status(400).json({
        success: false,
        message: 'Leave type, start date, end date, and reason are all required.',
      });
    }

    const applicantEmail = (req.user?.email || reqEmail || '').toLowerCase().trim();
    const applicantName = req.user?.name || reqName || 'Applicant';
    const role = String(req.user?.role || 'TEACHER').toUpperCase().trim();

    if (role === 'WARDEN' && studentId) {
      const student = await Student.findById(studentId).lean();
      if (!student || student.studentType !== 'Hostel') return res.status(404).json({ success: false, message: 'Select an enrolled hostel resident.' });
      const allocation = await HostelAllocation.findOne({ status: 'ACTIVE_RESIDENT', $or: [{ studentId: student._id }, { studentRoll: student.rollNo || student.studentId }] });
      if (!allocation) return res.status(404).json({ success: false, message: 'The student has no active hostel room allocation.' });
      const assignedRoom = await HostelRoom.findOne({ blockName: allocation.blockName, roomNo: allocation.roomNo });
      const isAssignedToRequester = assignedRoom && (
        String(assignedRoom.wardenEmail || '').toLowerCase() === String(req.user.email || '').toLowerCase() ||
        String(assignedRoom.wardenName || '') === String(req.user.name || '')
      );
      if (!isAssignedToRequester) return res.status(403).json({ success: false, message: 'You can create a request only for residents in your assigned rooms.' });
      const from = new Date(fromDate);
      const to = new Date(toDate);
      if (!Number.isFinite(from.getTime()) || !Number.isFinite(to.getTime()) || to < from) return res.status(400).json({ success: false, message: 'Enter a valid leave date range.' });
      const days = Math.ceil((to - from) / 86400000) + 1;
      const count = await LeaveRequest.countDocuments();
      const leaveId = `LV-${301 + count}-${Date.now().toString().slice(-3)}`;
      const leave = await LeaveRequest.create({
        leaveId,
        applicantName: student.name,
        applicantEmail: student.email,
        role: 'STUDENT',
        leaveType,
        fromDate,
        toDate,
        days,
        reason: reason.trim(),
        substitute: 'N/A',
        targetRoles: ['PRINCIPAL'],
        targetLabel: 'Principal (submitted by Hostel Warden)',
        assignedWardenEmail: String(req.user.email || '').toLowerCase(),
        assignedWardenName: req.user.name || '',
        studentType: 'Hostel',
        gradeClass: student.gradeClass || '',
        section: student.section || '',
        status: 'PENDING_APPROVAL',
      });
      emitRealtimeEvent({ event: 'leave_updated', roles: ['WARDEN', 'PRINCIPAL', 'INSTITUTION_ADMIN'], emails: [req.user.email, student.email], data: { leaveId: leave._id, action: 'created_for_student' } });
      return res.status(201).json({ success: true, message: `Leave request ${leaveId} submitted for ${student.name}.`, leave });
    }

    if (!applicantEmail) {
      return res.status(400).json({
        success: false,
        message: 'Applicant email is required to submit leave request.',
      });
    }

    // Enforce recipient rules by applicant role & student residency
    let targetRoles = ['PRINCIPAL', 'INSTITUTION_ADMIN'];
    let targetLabel = 'Principal & Institution Admin';
    let assignedTeacherEmail = '';
    let assignedTeacherEmails = [];
    let assignedTeacherName = '';
    let assignedWardenEmail = '';
    let assignedWardenName = '';
    let studentType = '';
    let gradeClass = '';
    let section = '';

    if (role === 'STUDENT') {
      const { student } = await resolveStudentForUser(req.user);
      studentType = student?.studentType === 'Hostel' ? 'Hostel' : student?.studentType === 'Day Scholar' ? 'Day Scholar' : '';
      gradeClass = student?.gradeClass || '';
      section = student?.section || '';
      const classTeacher = (await findClassTeachersForStudent(student))[0] || null;
      const warden = await findAssignedWardenForStudent(student);
      const recipientMap = {
        WARDEN_AND_TEACHER: ['WARDEN', 'TEACHER'],
        WARDEN_AND_PRINCIPAL: ['WARDEN', 'PRINCIPAL'],
        TEACHER_AND_PRINCIPAL: ['TEACHER', 'PRINCIPAL'],
        WARDEN: ['WARDEN'],
        TEACHER: ['TEACHER'],
        PRINCIPAL: ['PRINCIPAL'],
      };
      const requestedRoles = Object.hasOwn(recipientMap, recipientKey) ? recipientMap[recipientKey] : null;
      if (!requestedRoles || (requestedRoles.includes('WARDEN') && !warden) || (requestedRoles.includes('TEACHER') && !classTeacher)) {
        return res.status(400).json({ success: false, message: 'The selected leave recipient is not assigned to your student record.' });
      }
      targetRoles = requestedRoles;
      if (targetRoles.includes('TEACHER')) {
        assignedTeacherEmail = classTeacher.teacherEmail;
        assignedTeacherEmails = [classTeacher.teacherEmail];
        assignedTeacherName = classTeacher.teacherName;
      }
      if (targetRoles.includes('WARDEN')) {
        assignedWardenEmail = warden.wardenEmail;
        assignedWardenName = warden.wardenName;
        if (req.body.selectedWardenEmail && String(req.body.selectedWardenEmail).toLowerCase().trim() !== assignedWardenEmail) {
          return res.status(400).json({ success: false, message: 'The selected warden is not assigned to your hostel room.' });
        }
      }
      const names = targetRoles.map((target) => target === 'WARDEN' ? assignedWardenName : target === 'TEACHER' ? assignedTeacherName : 'Principal');
      targetLabel = names.join(' & ');
    } else if (role === 'TEACHER') {
      if (recipientKey === 'PRINCIPAL') {
        targetRoles = ['PRINCIPAL'];
        targetLabel = 'Principal Only';
      } else if (recipientKey === 'INSTITUTION_ADMIN') {
        targetRoles = ['INSTITUTION_ADMIN'];
        targetLabel = 'Institution Admin Only';
      } else {
        targetRoles = ['PRINCIPAL', 'INSTITUTION_ADMIN'];
        targetLabel = 'Principal & Institution Admin';
      }
    } else {
      if (recipientKey === 'PRINCIPAL') {
        targetRoles = ['PRINCIPAL'];
        targetLabel = 'Principal Only';
      } else {
        targetRoles = ['PRINCIPAL', 'INSTITUTION_ADMIN'];
        targetLabel = 'Principal & Institution Admin';
      }
    }

    const start = new Date(fromDate);
    const end = new Date(toDate);
    const diffTime = Math.abs(end - start);
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
    const days = isNaN(diffDays) || diffDays < 1 ? 1 : diffDays;

    const count = await LeaveRequest.countDocuments();
    const leaveId = `LV-${301 + count}-${Date.now().toString().slice(-3)}`;

    const leave = await LeaveRequest.create({
      leaveId,
      applicantName,
      applicantEmail,
      role,
      leaveType,
      fromDate,
      toDate,
      days,
      reason: reason.trim(),
      substitute: substitute.trim() || 'N/A',
      targetRoles,
      targetLabel,
      assignedTeacherEmail,
      assignedTeacherEmails,
      assignedTeacherName,
      assignedWardenEmail,
      assignedWardenName,
      studentType,
      gradeClass,
      section,
      status: 'PENDING_APPROVAL',
    });

    emitRealtimeEvent({
      event: 'leave_updated',
      roles: targetRoles.filter((target) => !['TEACHER', 'WARDEN'].includes(target)),
      emails: [applicantEmail, ...assignedTeacherEmails, assignedWardenEmail].filter(Boolean),
      data: {
        leaveId: leave.leaveId,
        targetRoles,
        assignedTeacherEmails,
        status: leave.status,
      },
    });

    res.status(201).json({
      success: true,
      message: `Leave application submitted to ${targetLabel}.`,
      leave,
    });
  } catch (error) {
    next(error);
  }
};

// Update leave status (Approve, Reject, or Cancel)
exports.updateLeaveStatus = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const { id } = req.params;
    const { status, remarks = '' } = req.body;

    if (!['APPROVED', 'REJECTED', 'CANCELLED', 'PENDING_APPROVAL'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Status must be 'APPROVED', 'REJECTED', or 'CANCELLED'.",
      });
    }

    const query = mongoose.Types.ObjectId.isValid(id) ? { _id: id } : { leaveId: id };
    const existingLeave = await LeaveRequest.findOne(query);

    if (!existingLeave) {
      return res.status(404).json({
        success: false,
        message: 'Leave request not found.',
      });
    }

    const userRole = String(req.user?.role || '').toUpperCase().trim();
    const isPermittedReviewer = await canUserReviewLeave(req.user, existingLeave);

    if (['APPROVED', 'REJECTED'].includes(status) && !isPermittedReviewer) {
      return res.status(403).json({
        success: false,
        message: 'Only the assigned recipient authority (Principal / Admin / Assigned Teacher / Hostel Warden) can decide this leave request.',
      });
    }

    if (status === 'CANCELLED' && !isPermittedReviewer && existingLeave.applicantEmail !== req.user?.email) {
      return res.status(403).json({
        success: false,
        message: 'You are only authorized to cancel your own leave requests.',
      });
    }

    const roleDisplay =
      userRole === 'PRINCIPAL'
        ? 'Principal'
        : userRole === 'WARDEN'
        ? 'Hostel Warden'
        : userRole === 'TEACHER'
        ? 'Class Teacher'
        : 'Admin';

    let reviewerName = null;
    let decisionBy = null;
    let cancelledBy = null;

    if (status === 'CANCELLED') {
      if (!isPermittedReviewer || existingLeave.applicantEmail === req.user?.email) {
        cancelledBy = `${req.user?.name || 'Applicant'} (Applicant)`;
        reviewerName = null;
        decisionBy = null;
      } else {
        cancelledBy = `${req.user?.name || roleDisplay} (${roleDisplay})`;
        reviewerName = cancelledBy;
        decisionBy = roleDisplay;
      }
    } else if (['APPROVED', 'REJECTED'].includes(status)) {
      reviewerName = `${req.user?.name || roleDisplay} (${roleDisplay})`;
      decisionBy = roleDisplay;
      cancelledBy = null;
    }

    existingLeave.status = status;
    existingLeave.reviewedBy = reviewerName;
    existingLeave.decisionBy = decisionBy;
    existingLeave.cancelledBy = cancelledBy;
    existingLeave.reviewedAt = new Date();
    if (remarks !== undefined) {
      existingLeave.remarks = remarks.trim();
    }
    await existingLeave.save();

    const decisionText = status === 'APPROVED' ? 'approved' : status === 'REJECTED' ? 'rejected' : status === 'CANCELLED' ? 'cancelled' : 'updated';
    const actedBy = cancelledBy || reviewerName || roleDisplay;

    emitRealtimeEvent({
      event: 'leave_updated',
      roles: [...(existingLeave.targetRoles || [])],
      emails: [existingLeave.applicantEmail, ...(existingLeave.assignedTeacherEmails || [])],
      data: {
        leaveId: existingLeave.leaveId,
        targetRoles: existingLeave.targetRoles || [],
        assignedTeacherEmails: existingLeave.assignedTeacherEmails || [],
        status: existingLeave.status,
      },
    });

    res.status(200).json({
      success: true,
      message: `Leave request ${existingLeave.leaveId} has been ${decisionText} by ${actedBy}.`,
      leave: existingLeave,
    });
  } catch (error) {
    next(error);
  }
};

// Delete / Cancel leave request
exports.deleteLeave = async (req, res, next) => {
  try {
    if (!checkDbConnection(res)) return;

    const { id } = req.params;
    const query = mongoose.Types.ObjectId.isValid(id) ? { _id: id } : { leaveId: id };

    const leave = await LeaveRequest.findOne(query);
    if (!leave) {
      return res.status(404).json({
        success: false,
        message: 'Leave request not found.',
      });
    }

    const userEmail = String(req.user?.email || '').toLowerCase().trim();
    const isPermitted = (await canUserReviewLeave(req.user, leave)) || leave.applicantEmail === userEmail;
    if (!isPermitted) {
      return res.status(403).json({ success: false, message: 'Not authorized to remove this leave request.' });
    }

    await LeaveRequest.findByIdAndDelete(leave._id);
    emitRealtimeEvent({
      event: 'leave_updated',
      roles: [...(leave.targetRoles || [])],
      emails: [leave.applicantEmail, ...(leave.assignedTeacherEmails || [])],
      data: { leaveId: leave.leaveId, deleted: true },
    });

    res.status(200).json({
      success: true,
      message: `Leave application ${leave.leaveId} was cancelled successfully.`,
    });
  } catch (error) {
    next(error);
  }
};
