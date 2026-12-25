const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const User = require('../models/User');
const Student = require('../models/Student');
const Teacher = require('../models/Teacher');
const Department = require('../models/Department');
const FeeInvoice = require('../models/FeeInvoice');
const FeePayment = require('../models/FeePayment');
const Book = require('../models/Book');
const HostelAllocation = require('../models/HostelAllocation');
const InstitutionEvent = require('../models/InstitutionEvent');
const AdminComplaint = require('../models/AdminComplaint');
const Institution = require('../models/Institution');
const InstitutionSetting = require('../models/InstitutionSetting');
const { buildInstitutionBranding, getTenantId, requireTenantId, applyTenantFilter } = require('../utils/tenantScope');
const { loadPlanForInstitution, checkStudentQuota, checkStaffQuota } = require('../middleware/featureMiddleware');
const Attendance = require('../models/Attendance');
const AuditLog = require('../models/AuditLog');
const ExamResult = require('../models/ExamResult');
const Expense = require('../models/Expense');
const TransportRoute = require('../models/TransportRoute');
const Notice = require('../models/Notice');
const Admission = require('../models/Admission');
const BookIssue = require('../models/BookIssue');
const HostelRoom = require('../models/HostelRoom');
const LeaveRequest = require('../models/LeaveRequest');
const TeacherAllocation = require('../models/TeacherAllocation');
const Assignment = require('../models/Assignment');
const Exam = require('../models/Exam');
const Scholarship = require('../models/Scholarship');
const FeeStructure = require('../models/FeeStructure');
const HostelOutpass = require('../models/HostelOutpass');
const HostelComplaint = require('../models/HostelComplaint');
const CommunicationMessage = require('../models/CommunicationMessage');
const { logAudit } = require('../utils/auditLogger');
const { emitRealtimeEvent } = require('../utils/realtimeEvents');

// Ensure per-institution InstitutionSetting object exists if needed
const ensureSettingsDoc = async (institutionId) => {
  try {
    if (!institutionId) return null;
    const existing = await InstitutionSetting.findOne({ institutionId });
    if (existing) return existing;

    const inst = await Institution.findById(institutionId);
    return await InstitutionSetting.create({
      institutionId,
      institutionName: inst?.name || '',
      institutionCode: inst?.code || '',
      logo: inst?.logo || '',
      address: inst?.address || '',
      contactPhone: inst?.phone || '',
      contactEmail: inst?.email || '',
      website: inst?.website || '',
      affiliation: inst?.affiliation || '',
    });
  } catch (err) {
    console.error('ensureSettingsDoc error:', err);
    return null;
  }
};

// -------------------------------------------------------------
// 1. DASHBOARD STATS
// -------------------------------------------------------------
exports.getDashboardStats = async (req, res) => {
  try {
    const tenantId = getTenantId(req);
    if (tenantId) {
      await ensureSettingsDoc(tenantId);
    }

    const [
      studentCount,
      facultyCount,
      invoices,
      payments,
      complaintCount,
      bookCount,
      residentCount,
      eventCount,
      attendanceRecords,
    ] = await Promise.all([
      Student.countDocuments(),
      Teacher.countDocuments(),
      FeeInvoice.find(),
      FeePayment.find({ status: 'COMPLETED' }),
      AdminComplaint.countDocuments({ status: { $in: ['OPEN', 'IN_PROGRESS'] } }),
      Book.countDocuments(),
      HostelAllocation.countDocuments({ status: 'ACTIVE_RESIDENT' }),
      InstitutionEvent.countDocuments(),
      Attendance.find(),
    ]);

    const totalCollected = payments.reduce((sum, p) => sum + (p.amountPaid || 0), 0);
    const totalDues = invoices.reduce((sum, i) => sum + (i.dueAmount || 0), 0);

    // Compute real attendance average & weekly breakdown from database records
    const presentAtt = attendanceRecords.filter((a) => a.status === 'Present' || a.status === 'Late').length;
    const attendanceAverage = attendanceRecords.length > 0
      ? Number(((presentAtt / attendanceRecords.length) * 100).toFixed(1))
      : 0;

    const dayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const weeklyAttendance = dayNames.map((day, idx) => {
      const targetJsDay = idx + 1;
      const dayRecords = attendanceRecords.filter((r) => {
        if (!r.date) return false;
        const d = new Date(r.date);
        return !isNaN(d.getTime()) && d.getDay() === targetJsDay;
      });
      const dayPresent = dayRecords.filter((r) => r.status === 'Present' || r.status === 'Late').length;
      const pct = dayRecords.length > 0 ? Math.round((dayPresent / dayRecords.length) * 100) : 0;
      return { day, attendance: pct };
    });

    const [
      recentComplaints,
      upcomingEvents,
      pendingAdmissionsCount,
      overdueBooksCount,
      highPriorityComplaintsCount,
      pendingParentsCount,
      pendingAccountApprovalsCount,
      pendingLeavesCount,
      settingsDoc,
    ] = await Promise.all([
      AdminComplaint.find().sort({ createdAt: -1 }).limit(5),
      InstitutionEvent.find().sort({ startDate: 1 }).limit(4),
      Admission.countDocuments({ status: { $in: ['SUBMITTED', 'UNDER_REVIEW', 'Pending'] } }),
      BookIssue.countDocuments({ status: 'OVERDUE' }),
      AdminComplaint.countDocuments({ status: { $in: ['OPEN', 'IN_PROGRESS'] }, priority: { $in: ['HIGH', 'CRITICAL', 'Urgent'] } }),
      User.countDocuments({
        role: 'PARENT',
        $or: [
          { parentApprovalStatus: 'PENDING' },
          { parentApproved: { $ne: true }, parentApprovalStatus: { $nin: ['APPROVED', 'REJECTED'] } },
        ],
      }),
      User.countDocuments({
        accountApprovalStatus: 'PENDING',
        role: {
          $in: [
            'STUDENT',
            'TEACHER',
            'PRINCIPAL',
            'ACCOUNTANT',
            'LIBRARIAN',
            'WARDEN',
            'TRANSPORT_MANAGER',
            'EXAM_CONTROLLER',
            'RECEPTIONIST',
            'NURSE',
            'SECURITY',
          ],
        },
      }),
      LeaveRequest.countDocuments({ status: 'PENDING_APPROVAL' }),
      InstitutionSetting.findOne().lean(),
    ]);

    const systemAlerts = [];
    if (pendingParentsCount > 0) {
      systemAlerts.push({
        id: 'parent-approvals-pending',
        severity: 'warning',
        title: `${pendingParentsCount} Pending Parent Approval${pendingParentsCount > 1 ? 's' : ''}`,
        description: 'Parents awaiting portal verification and student linking.',
        route: '/approvals/parents',
      });
    }
    if (pendingAccountApprovalsCount > 0) {
      systemAlerts.push({
        id: 'account-approvals-pending',
        severity: 'warning',
        title: `${pendingAccountApprovalsCount} Pending Account Approval${pendingAccountApprovalsCount > 1 ? 's' : ''}`,
        description: 'Registered staff or student accounts awaiting institution approval.',
        route: '/admin/users',
      });
    }
    if (pendingLeavesCount > 0) {
      systemAlerts.push({
        id: 'leave-requests-pending',
        severity: 'warning',
        title: `${pendingLeavesCount} Pending Leave Request${pendingLeavesCount > 1 ? 's' : ''}`,
        description: 'Staff or student leave applications waiting for action.',
        route: '/leave/requests',
      });
    }
    if (highPriorityComplaintsCount > 0) {
      systemAlerts.push({
        id: 'complaints-urgent',
        severity: 'critical',
        title: `${highPriorityComplaintsCount} High-Priority Grievance${highPriorityComplaintsCount > 1 ? 's' : ''}`,
        description: 'Open complaints flagged for urgent administrative review.',
        route: '/admin/complaints',
      });
    }
    if (pendingAdmissionsCount > 0) {
      systemAlerts.push({
        id: 'admissions-pending',
        severity: 'warning',
        title: `${pendingAdmissionsCount} Pending Admission Application${pendingAdmissionsCount > 1 ? 's' : ''}`,
        description: 'Applications awaiting review and approval workflow.',
        route: '/admin/admissions',
      });
    }
    if (overdueBooksCount > 0) {
      systemAlerts.push({
        id: 'library-overdue',
        severity: 'warning',
        title: `${overdueBooksCount} Overdue Library Loan${overdueBooksCount > 1 ? 's' : ''}`,
        description: 'Active book issues past scheduled return dates.',
        route: '/admin/library',
      });
    }
    if (totalDues > 0) {
      systemAlerts.push({
        id: 'finance-dues',
        severity: 'info',
        title: `₹${totalDues.toLocaleString()} Outstanding Fee Dues`,
        description: 'Unpaid balances tracked across active student fee invoices.',
        route: '/admin/finance',
      });
    }

    res.status(200).json({
      success: true,
      data: {
        stats: {
          totalStudents: studentCount,
          totalFaculty: facultyCount,
          totalRevenue: totalCollected,
          totalOutstandingDues: totalDues,
          activeComplaints: complaintCount,
          criticalAlertsCount: highPriorityComplaintsCount,
          pendingAdmissionsCount,
          pendingParentsCount,
          pendingAccountApprovalsCount,
          pendingLeavesCount,
          overdueBooksCount,
          totalBooks: bookCount,
          activeResidents: residentCount,
          upcomingEvents: eventCount,
          attendanceAverage,
          academicYear: settingsDoc?.academicYear || null,
        },
        weeklyAttendance,
        recentComplaints,
        upcomingEvents,
        systemAlerts,
      },
    });
  } catch (err) {
    console.error('getDashboardStats error:', err);
    res.status(500).json({ success: false, message: 'Server error loading admin stats', error: err.message });
  }
};

// -------------------------------------------------------------
// 2. ROLE & USER MANAGEMENT
// -------------------------------------------------------------
exports.getUsers = async (req, res) => {
  try {
    const { role, search } = req.query;
    let query = {};

    if (role && role !== 'ALL') {
      query.role = role;
    }
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
      ];
    }

    const users = await User.find(query)
      .select('-password')
      .populate('linkedStudentId', 'name rollNo studentId gradeClass section studentType email')
      .sort({ createdAt: -1 });
    res.status(200).json({ success: true, data: users });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to fetch users', error: err.message });
  }
};

exports.getParentApprovals = async (req, res) => {
  try {
    const tenantFilter = applyTenantFilter(req, {});
    const [parentUsers, students] = await Promise.all([
      User.find({ ...tenantFilter, role: 'PARENT' })
        .select('-password')
        .populate('linkedStudentId', 'name rollNo studentId gradeClass section studentType email parentEmail institutionId')
        .sort({ createdAt: -1 })
        .lean(),
      Student.find(tenantFilter)
        .select('_id name rollNo studentId gradeClass section studentType email parentEmail parentName institutionId')
        .sort({ gradeClass: 1, name: 1 })
        .lean(),
    ]);

    const normalizedParents = parentUsers.map((p) => {
      let approvalStatus = p.parentApprovalStatus;
      if (!approvalStatus || (approvalStatus === 'APPROVED' && p.parentApproved === false)) {
        approvalStatus = p.parentApproved === false ? 'PENDING' : 'APPROVED';
      }
      const autoMatchedStudent =
        p.linkedStudentId ||
        students.find(
          (s) =>
            (s.parentEmail && s.parentEmail.toLowerCase().trim() === (p.email || '').toLowerCase().trim()) ||
            (p.linkedStudentEmail && s.email && s.email.toLowerCase().trim() === p.linkedStudentEmail.toLowerCase().trim())
        ) ||
        null;

      return {
        ...p,
        approvalStatus,
        parentApprovalStatus: approvalStatus,
        suggestedStudent: autoMatchedStudent,
      };
    });

    const summary = {
      total: normalizedParents.length,
      pending: normalizedParents.filter((p) => p.approvalStatus === 'PENDING').length,
      approved: normalizedParents.filter((p) => p.approvalStatus === 'APPROVED').length,
      rejected: normalizedParents.filter((p) => p.approvalStatus === 'REJECTED').length,
    };

    res.status(200).json({
      success: true,
      summary,
      data: normalizedParents,
      students,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to load parent approval requests', error: err.message });
  }
};

exports.approveAndLinkParent = async (req, res) => {
  try {
    const { studentId, studentRoll, approved = true, action, remark = '' } = req.body;
    const tenantId = getTenantId(req);
    const parentUser = await User.findOne({
      _id: req.params.id,
      role: 'PARENT',
    });
    if (!parentUser) {
      return res.status(404).json({ success: false, message: 'Parent user account not found in your institution.' });
    }
    if (
      tenantId &&
      parentUser.institutionId &&
      String(parentUser.institutionId) !== String(tenantId)
    ) {
      return res.status(403).json({ success: false, message: 'Access denied for parent account in another institution.' });
    }
    if (tenantId && !parentUser.institutionId) {
      parentUser.institutionId = tenantId;
    }

    const decision =
      action || (approved === false ? 'REJECT' : approved === true ? 'APPROVE' : 'APPROVE');
    const reviewerName = req.user?.name || req.user?.role || 'Administration';

    if (decision === 'REJECT' || approved === false) {
      parentUser.parentApproved = false;
      parentUser.parentApprovalStatus = action === 'PENDING' ? 'PENDING' : 'REJECTED';
      parentUser.parentApprovalRemark =
        String(remark || '').trim() ||
        (action === 'PENDING' ? 'Returned to pending verification' : 'Website visit request declined by Principal / Admin');
      parentUser.parentReviewedBy = reviewerName;
      parentUser.parentReviewedAt = new Date();
      parentUser.linkedStudentId = null;
      parentUser.linkedStudentEmail = '';
      await parentUser.save();

      await Student.updateMany(
        { parentUserId: parentUser._id },
        { $set: { parentUserId: null } }
      ).catch(() => {});

      await logAudit({
        actor: reviewerName,
        actorEmail: req.user?.email,
        actorRole: req.user?.role || 'INSTITUTION_ADMIN',
        action: action === 'PENDING' ? 'REVOKE_PARENT_ACCESS' : 'REJECT_PARENT_ACCESS',
        resource: `Parent ${parentUser.email}`,
        req,
      });

      emitRealtimeEvent({
        event: 'parent_approval_updated',
        roles: ['PRINCIPAL', 'INSTITUTION_ADMIN', 'ADMIN'],
        emails: [parentUser.email],
        institutionId: parentUser.institutionId,
        data: {
          action: parentUser.parentApprovalStatus,
          parentId: parentUser._id,
          parentEmail: parentUser.email,
        },
      });

      return res.status(200).json({
        success: true,
        message:
          action === 'PENDING'
            ? `Parent account moved back to pending approval for ${parentUser.name}.`
            : `Website visit request rejected for ${parentUser.name}.`,
        data: parentUser,
      });
    }

    // Resolve explicit studentId, studentRoll, or auto-match student within the same institution
    const effectiveTenantId = tenantId || parentUser.institutionId;
    const stuScope = effectiveTenantId ? { institutionId: effectiveTenantId } : {};
    let student = null;
    if (studentId) {
      student = await Student.findById(studentId);
      if (
        student &&
        effectiveTenantId &&
        student.institutionId &&
        String(student.institutionId) !== String(effectiveTenantId)
      ) {
        student = null;
      }
    } else if (studentRoll && String(studentRoll).trim()) {
      const rollRegex = new RegExp(`^${String(studentRoll).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
      student = await Student.findOne({
        ...stuScope,
        $or: [{ rollNo: rollRegex }, { studentId: rollRegex }],
      });
    } else if (parentUser.linkedStudentId) {
      student = await Student.findOne({ _id: parentUser.linkedStudentId, ...stuScope });
    } else {
      const pEmail = String(parentUser.email || '').toLowerCase().trim();
      student = await Student.findOne({
        ...stuScope,
        $or: [
          { parentEmail: new RegExp(`^${pEmail.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') },
          ...(parentUser.linkedStudentEmail
            ? [{ email: new RegExp(`^${String(parentUser.linkedStudentEmail).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') }]
            : []),
        ],
      });
    }

    parentUser.role = 'PARENT';
    parentUser.parentApproved = true;
    parentUser.parentApprovalStatus = 'APPROVED';
    parentUser.accountApprovalStatus = 'APPROVED';
    parentUser.parentApprovalRemark = String(remark || '').trim() || 'Approved for student portal access';
    parentUser.parentReviewedBy = reviewerName;
    parentUser.parentReviewedAt = new Date();
    parentUser.isActive = true;

    if (student) {
      parentUser.linkedStudentId = student._id;
      parentUser.linkedStudentEmail = student.email || '';
      await parentUser.save();

      const studentPatch = {
        parentUserId: parentUser._id,
        parentEmail: parentUser.email,
      };
      if (!student.parentName || student.parentName === 'Not specified') {
        studentPatch.parentName = parentUser.name;
      }
      await Student.findByIdAndUpdate(student._id, { $set: studentPatch });
    } else {
      await parentUser.save();
    }

    await logAudit({
      actor: reviewerName,
      actorEmail: req.user?.email,
      actorRole: req.user?.role || 'INSTITUTION_ADMIN',
      action: 'APPROVE_LINK_PARENT',
      resource: student
        ? `Parent ${parentUser.email} -> Student ${student.name} (Roll ${student.rollNo})`
        : `Parent ${parentUser.email} (Portal access approved; child link pending)`,
      req,
    });

    emitRealtimeEvent({
      event: 'parent_approval_updated',
      roles: ['PRINCIPAL', 'INSTITUTION_ADMIN', 'ADMIN'],
      emails: [parentUser.email, ...(student?.email ? [student.email] : [])],
      institutionId: parentUser.institutionId,
      data: {
        action: 'APPROVED',
        parentId: parentUser._id,
        parentEmail: parentUser.email,
        studentId: student?._id || null,
      },
    });

    const updated = await User.findById(parentUser._id)
      .select('-password')
      .populate('linkedStudentId', 'name rollNo studentId gradeClass section studentType email');

    res.status(200).json({
      success: true,
      message: student
        ? `${parentUser.name} approved for website access & linked exclusively to ${student.name} (Roll ${student.rollNo || 'N/A'})!`
        : `${parentUser.name} approved for website access! You can link their child once a student record is enrolled.`,
      data: updated,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to approve and link parent', error: err.message });
  }
};

exports.createUser = async (req, res) => {
  try {
    const { name, email, password, role, phone, institutionId: requestedInstId } = req.body;
    const normalizedEmail = String(email || '').trim().toLowerCase();

    const existing = await User.findOne({ email: normalizedEmail }).setOptions({ bypassTenantFilter: true });
    if (existing) {
      return res.status(400).json({ success: false, message: 'A user with that email already exists.' });
    }

    const validRoles = [
      'SUPER_ADMIN',
      'INSTITUTION_ADMIN',
      'PRINCIPAL',
      'TEACHER',
      'STUDENT',
      'PARENT',
      'ACCOUNTANT',
      'LIBRARIAN',
      'WARDEN',
      'TRANSPORT_MANAGER',
      'EXAM_CONTROLLER',
      'RECEPTIONIST',
      'NURSE',
      'SECURITY',
    ];
    const assignedRole = validRoles.includes(role) ? role : 'TEACHER';

    if (assignedRole === 'SUPER_ADMIN' && req.user?.role !== 'SUPER_ADMIN') {
      return res.status(403).json({
        success: false,
        message: 'Only Platform Super Admin can create Super Admin accounts.',
      });
    }

    let resolvedInstId = getTenantId(req);
    if (req.user?.role === 'SUPER_ADMIN' && assignedRole !== 'SUPER_ADMIN') {
      resolvedInstId = requestedInstId || resolvedInstId;
      if (!resolvedInstId) {
        return res.status(400).json({
          success: false,
          message: 'Please select an institution when provisioning a school user.',
        });
      }
    }

    if (assignedRole === 'STUDENT') {
      const quota = await checkStudentQuota(resolvedInstId);
      if (!quota.allowed) {
        return res.status(403).json({
          success: false,
          code: 'STUDENT_LIMIT_REACHED',
          quota,
          message: `Student limit reached (${quota.currentStudents}/${quota.studentLimit} under ${quota.planName}). Request a limit extension from Platform Super Admin.`,
        });
      }
    } else if ([
      'TEACHER',
      'TRANSPORT_MANAGER',
      'EXAM_CONTROLLER',
      'RECEPTIONIST',
      'NURSE',
      'SECURITY',
    ].includes(assignedRole)) {
      const quota = await checkStaffQuota(resolvedInstId);
      if (!quota.allowed) {
        return res.status(403).json({
          success: false,
          code: 'STAFF_LIMIT_REACHED',
          quota,
          message: `Staff limit reached (${quota.currentStaff}/${quota.staffLimit} under ${quota.planName}).`,
        });
      }
    }

    const user = new User({
      name,
      email: normalizedEmail,
      password: password || 'Password@123',
      role: assignedRole,
      institutionId: assignedRole === 'SUPER_ADMIN' ? null : resolvedInstId,
      phone: phone || '',
      isActive: true,
      accountApprovalStatus: 'APPROVED',
    });

    await user.save();
    const createdUser = await User.findById(user._id).select('-password');

    res.status(201).json({
      success: true,
      message: `User ${name} created with role ${assignedRole}!`,
      data: createdUser,
    });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message || 'Failed to create user' });
  }
};

exports.reviewUserAccount = async (req, res) => {
  try {
    const institutionId = getTenantId(req);
    if (!institutionId) {
      return res.status(403).json({ success: false, message: 'Your account is not assigned to an institution.' });
    }
    const { action, remark = '' } = req.body;
    if (!['APPROVE', 'REJECT'].includes(String(action || '').toUpperCase())) {
      return res.status(400).json({ success: false, message: 'Choose approve or reject for this account request.' });
    }

    const account = await User.findOne({ _id: req.params.id, institutionId });
    if (!account) {
      return res.status(404).json({ success: false, message: 'Account request was not found in your institution.' });
    }
    if (!['PENDING', 'REJECTED'].includes(account.accountApprovalStatus) || ['INSTITUTION_ADMIN', 'SUPER_ADMIN', 'PARENT'].includes(account.role)) {
      return res.status(400).json({ success: false, message: 'This account is not eligible for institution account approval.' });
    }

    const approved = String(action).toUpperCase() === 'APPROVE';
    account.accountApprovalStatus = approved ? 'APPROVED' : 'REJECTED';
    account.accountApprovalRemark = String(remark || '').trim();
    account.accountReviewedBy = req.user?.name || req.user?.email || 'Institution Administrator';
    account.accountReviewedAt = new Date();
    await account.save();

    if (approved && account.role === 'STUDENT') {
      const existingStudent = await Student.findOne({ email: account.email, institutionId });
      if (!existingStudent) {
        const studentCount = await Student.countDocuments({ institutionId });
        await Student.create({
          studentId: `STU-${1001 + studentCount}-${Date.now().toString().slice(-4)}`,
          name: account.name,
          email: account.email,
          phone: account.phone || '',
          gradeClass: '',
          section: '',
          rollNo: '',
          parentName: '',
          address: '',
          attendancePercent: null,
          status: 'Active',
          institutionId,
        });
      }
    }
    if (approved && account.role === 'TEACHER') {
      const existingTeacher = await Teacher.findOne({ email: account.email, institutionId });
      if (!existingTeacher) {
        const teacherCount = await Teacher.countDocuments({ institutionId });
        await Teacher.create({
          teacherId: `TCH-${201 + teacherCount}-${Date.now().toString().slice(-4)}`,
          name: account.name,
          email: account.email,
          department: 'General',
          phone: account.phone || 'Not specified',
          designation: 'Faculty',
          status: 'Active',
          institutionId,
        });
      }
    }

    emitRealtimeEvent({
      event: 'account_approval_updated',
      roles: ['INSTITUTION_ADMIN', account.role],
      institutionId,
      emails: [account.email],
      data: { action: account.accountApprovalStatus, accountId: account._id, role: account.role },
    });

    if (approved && account.role === 'STUDENT') {
      emitRealtimeEvent({
        event: 'student_updated',
        roles: ['ADMIN', 'INSTITUTION_ADMIN', 'PRINCIPAL', 'STUDENT'],
        institutionId,
        emails: [account.email],
        data: { created: true, selfRegisteredApproved: true },
      });
    }

    return res.status(200).json({
      success: true,
      message: `${account.name}'s ${account.role.replace('_', ' ').toLowerCase()} account ${approved ? 'approved' : 'rejected'}.`,
      data: account,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: 'Failed to review account request.', error: error.message });
  }
};

exports.updateUserRole = async (req, res) => {
  try {
    const { role } = req.body;
    if (role === 'SUPER_ADMIN' && req.user?.role !== 'SUPER_ADMIN') {
      return res.status(403).json({
        success: false,
        message: 'Only Platform Super Admin can assign the SUPER_ADMIN role.',
      });
    }
    const user = await User.findByIdAndUpdate(req.params.id, { role }, { new: true }).select('-password');
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    res.status(200).json({ success: true, message: `User role updated to ${role}!`, data: user });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to update user role', error: err.message });
  }
};

exports.toggleUserStatus = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });

    user.isActive = !user.isActive;
    await user.save();

    res.status(200).json({
      success: true,
      message: `User ${user.name} is now ${user.isActive ? 'Active' : 'Suspended'}.`,
      data: { _id: user._id, isActive: user.isActive },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to toggle status', error: err.message });
  }
};

exports.resetUserPassword = async (req, res) => {
  try {
    const { newPassword } = req.body;
    if (!newPassword || String(newPassword).trim().length < 6) {
      return res.status(400).json({ success: false, message: 'A new password (minimum 6 characters) is required.' });
    }
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(String(newPassword), salt);

    await User.findByIdAndUpdate(req.params.id, { password: hashedPassword });
    res.status(200).json({ success: true, message: 'Password reset successfully!' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to reset password', error: err.message });
  }
};

// -------------------------------------------------------------
// 3. EVENTS & ACADEMIC CALENDAR
// -------------------------------------------------------------
exports.getEvents = async (req, res) => {
  try {
    const { category, search } = req.query;
    let query = {};

    if (category && category !== 'ALL' && category !== 'Notice') {
      query.category = category;
    }
    if (search) {
      query.$or = [
        { title: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
      ];
    }

    const [rawEvents, rawNotices] = await Promise.all([
      category === 'Notice' ? Promise.resolve([]) : InstitutionEvent.find(query).sort({ startDate: 1 }).lean(),
      (!category || category === 'ALL' || category === 'Notice')
        ? Notice.find({
            status: 'Active',
            ...(search ? { $or: [{ title: { $regex: search, $options: 'i' } }, { content: { $regex: search, $options: 'i' } }] } : {}),
          }).sort({ date: 1 }).lean()
        : Promise.resolve([]),
    ]);

    const mappedEvents = rawEvents.map((e) => ({ ...e, sourceType: 'EVENT' }));
    const mappedNotices = rawNotices.map((n) => ({
      _id: n._id,
      title: n.title,
      description: n.content,
      category: 'Notice',
      startDate: n.date || new Date(n.createdAt).toISOString().split('T')[0],
      endDate: n.date || new Date(n.createdAt).toISOString().split('T')[0],
      targetAudience: n.audience || 'ALL',
      location: 'Notice Board',
      isHoliday: false,
      priority: n.priority || 'Normal',
      organizer: n.author || 'Administration',
      sourceType: 'NOTICE',
    }));

    const combined = [...mappedEvents, ...mappedNotices].sort((a, b) =>
      String(a.startDate || '').localeCompare(String(b.startDate || ''))
    );

    res.status(200).json({ success: true, data: combined, events: mappedEvents, notices: mappedNotices });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to fetch events', error: err.message });
  }
};

exports.createEvent = async (req, res) => {
  try {
    const { title, description, category, startDate, endDate, targetAudience, location, isHoliday, organizer } = req.body;

    const event = new InstitutionEvent({
      title,
      description,
      category: category || 'Academic',
      startDate,
      endDate: endDate || startDate,
      targetAudience: targetAudience || 'ALL',
      location: location || 'Campus',
      isHoliday: Boolean(isHoliday),
      organizer: organizer || 'Institution Admin',
    });

    await event.save();
    emitRealtimeEvent({ event: 'event_updated', roles: ['*'], data: { eventId: event._id } });
    res.status(201).json({ success: true, message: 'Calendar event published!', data: event });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to create event', error: err.message });
  }
};

exports.deleteEvent = async (req, res) => {
  try {
    await InstitutionEvent.findByIdAndDelete(req.params.id);
    emitRealtimeEvent({ event: 'event_updated', roles: ['*'], data: { eventId: req.params.id, deleted: true } });
    res.status(200).json({ success: true, message: 'Event removed from calendar.' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to delete event', error: err.message });
  }
};

exports.updateEvent = async (req, res) => {
  try {
    const { title, description, category, startDate, endDate, targetAudience, location, isHoliday, organizer } = req.body;
    const event = await InstitutionEvent.findById(req.params.id);
    if (!event) {
      return res.status(404).json({ success: false, message: 'Calendar event not found.' });
    }

    if (title !== undefined) event.title = String(title).trim();
    if (description !== undefined) event.description = description;
    if (category !== undefined) event.category = category;
    if (startDate !== undefined) event.startDate = startDate;
    if (endDate !== undefined) event.endDate = endDate || startDate;
    if (targetAudience !== undefined) event.targetAudience = targetAudience;
    if (location !== undefined) event.location = location;
    if (isHoliday !== undefined) event.isHoliday = Boolean(isHoliday);
    if (organizer !== undefined) event.organizer = organizer;

    await event.save();

    await logAudit({
      actor: req.user?.name || 'Admin',
      actorEmail: req.user?.email,
      actorRole: req.user?.role || 'INSTITUTION_ADMIN',
      action: 'UPDATE_EVENT',
      resource: `${event.title} (${event.startDate})`,
      req,
    });

    emitRealtimeEvent({ event: 'event_updated', roles: ['*'], data: { eventId: event._id } });

    res.status(200).json({ success: true, message: 'Calendar event updated!', data: event });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to update event', error: err.message });
  }
};

// -------------------------------------------------------------
// 4. COMPLAINTS & REQUESTS (CENTRALIZED GRIEVANCES)
// -------------------------------------------------------------
exports.getComplaints = async (req, res) => {
  try {
    const { category, status, search } = req.query;
    let query = {};

    if (category && category !== 'ALL') {
      query.category = category;
    }
    if (status && status !== 'ALL') {
      query.status = status;
    }
    if (search) {
      query.$or = [
        { ticketId: { $regex: search, $options: 'i' } },
        { complainantName: { $regex: search, $options: 'i' } },
        { subject: { $regex: search, $options: 'i' } },
      ];
    }

    const complaints = await AdminComplaint.find(query).sort({ createdAt: -1 });
    res.status(200).json({ success: true, data: complaints });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to fetch complaints', error: err.message });
  }
};

exports.createComplaint = async (req, res) => {
  try {
    const { category, subject, description } = req.body;
    if (!String(subject || '').trim() || !String(description || '').trim()) {
      return res.status(400).json({ success: false, message: 'Subject and description are required.' });
    }

    const ticketId = `CMP-${new Date().getFullYear()}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
    const allowedCategories = ['Academic', 'Hostel', 'Transport', 'Finance', 'Infrastructure', 'Discipline', 'General'];
    const normalizedCategory = String(category || 'General').trim();
    if (!allowedCategories.includes(normalizedCategory)) {
      return res.status(400).json({ success: false, message: 'Invalid complaint category.' });
    }
    const role = String(req.user?.role || '').toUpperCase();
    const complainantRole = role === 'STUDENT' || role === 'PARENT'
      ? role
      : role === 'TEACHER' || role === 'LIBRARIAN' || role === 'WARDEN'
        ? 'FACULTY'
        : 'STAFF';

    const complaint = new AdminComplaint({
      ticketId,
      complainantName: req.user.name,
      complainantRole,
      complainantEmail: req.user.email,
      category: normalizedCategory,
      subject: String(subject).trim().slice(0, 200),
      description: String(description).trim().slice(0, 5000),
      priority: 'MEDIUM',
      status: 'OPEN',
      assignedTo: 'Grievance Committee',
    });

    await complaint.save();
    res.status(201).json({ success: true, message: `Grievance registered with ticket #${ticketId}!`, data: complaint });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to log grievance', error: err.message });
  }
};

exports.resolveComplaint = async (req, res) => {
  try {
    const { status, resolutionNote, assignedTo } = req.body;
    const allowedStatuses = ['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'];
    if (status && !allowedStatuses.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid complaint status.' });
    }
    const updateData = {
      status: status || 'RESOLVED',
      resolutionNote: resolutionNote || 'Resolved and verified by Administration',
    };
    if (status === 'RESOLVED') {
      updateData.resolvedDate = new Date().toISOString().split('T')[0];
    }
    if (assignedTo) updateData.assignedTo = assignedTo;

    const complaint = await AdminComplaint.findByIdAndUpdate(req.params.id, updateData, { new: true });
    if (!complaint) return res.status(404).json({ success: false, message: 'Complaint not found.' });
    res.status(200).json({ success: true, message: `Ticket #${complaint.ticketId} marked as ${status}!`, data: complaint });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to resolve complaint', error: err.message });
  }
};

// -------------------------------------------------------------
// 5. INSTITUTION SETTINGS
// -------------------------------------------------------------
exports.getSettings = async (req, res) => {
  try {
    const tenantId = getTenantId(req);
    if (!tenantId) {
      if (req.user?.role === 'SUPER_ADMIN') {
        const defaultSettings = new InstitutionSetting({
          institutionName: 'Edu Sync AI Platform',
          institutionCode: 'PLATFORM',
        });
        return res.status(200).json({
          success: true,
          data: defaultSettings,
          branding: buildInstitutionBranding(null, defaultSettings),
        });
      }
      return res.status(403).json({
        success: false,
        message: 'No institution context associated with this account.',
      });
    }

    const [inst, plan] = await Promise.all([
      req.institution || Institution.findById(tenantId),
      null,
    ]);
    const resolvedPlan = await loadPlanForInstitution(inst);
    let settings = await InstitutionSetting.findOne({ institutionId: tenantId });
    if (!settings) {
      settings = await ensureSettingsDoc(tenantId);
    }

    res.status(200).json({
      success: true,
      data: settings,
      branding: buildInstitutionBranding(inst, settings, resolvedPlan),
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to fetch settings', error: err.message });
  }
};

exports.updateSettings = async (req, res) => {
  try {
    const tenantId = requireTenantId(req, res);
    if (!tenantId) return;

    const allowedFields = [
      'institutionName',
      'institutionCode',
      'hostelName',
      'enableHostelVisitors',
      'hostelVisitorRules',
      'logo',
      'affiliation',
      'principalName',
      'principalEmail',
      'principalPhone',
      'contactEmail',
      'contactPhone',
      'address',
      'city',
      'state',
      'pincode',
      'establishedYear',
      'about',
      'website',
      'academicYear',
      'curfewTime',
      'gradingSystem',
      'shifts',
      'currencySymbol',
      'attendanceThreshold',
      'autoGenerateStudentId',
      'enableEmailNotifications',
      'allowOnlineFeePayments',
      'receiptFooterNote',
      'signatureLabel',
    ];

    if (req.body.logo && String(req.body.logo).length > 850000) {
      return res.status(400).json({
        success: false,
        message: 'Logo file is too large. Please upload an image smaller than 500 KB.',
      });
    }

    const updatePayload = { institutionId: tenantId };
    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        updatePayload[field] =
          field === 'institutionCode' ? String(req.body[field]).trim().toUpperCase() : req.body[field];
      }
    });

    const settings = await InstitutionSetting.findOneAndUpdate(
      { institutionId: tenantId },
      { $set: updatePayload },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
    );

    const instUpdate = {};
    if (updatePayload.institutionName !== undefined) instUpdate.name = updatePayload.institutionName;
    if (updatePayload.institutionCode !== undefined && updatePayload.institutionCode) {
      instUpdate.code = updatePayload.institutionCode;
    }
    if (updatePayload.logo !== undefined) instUpdate.logo = updatePayload.logo;
    if (updatePayload.address !== undefined) instUpdate.address = updatePayload.address;
    if (updatePayload.contactPhone !== undefined) instUpdate.phone = updatePayload.contactPhone;
    if (updatePayload.contactEmail !== undefined) instUpdate.email = updatePayload.contactEmail;
    if (updatePayload.website !== undefined) instUpdate.website = updatePayload.website;
    if (updatePayload.affiliation !== undefined) instUpdate.affiliation = updatePayload.affiliation;
    if (updatePayload.principalName !== undefined) instUpdate.principalName = updatePayload.principalName;
    if (updatePayload.principalEmail !== undefined) instUpdate.principalEmail = updatePayload.principalEmail;
    if (updatePayload.principalPhone !== undefined) instUpdate.principalPhone = updatePayload.principalPhone;
    if (updatePayload.establishedYear !== undefined) instUpdate.establishedYear = updatePayload.establishedYear;
    if (updatePayload.about !== undefined) instUpdate.about = updatePayload.about;

    let updatedInst = req.institution || (await Institution.findById(tenantId));
    if (Object.keys(instUpdate).length > 0) {
      updatedInst = await Institution.findByIdAndUpdate(tenantId, { $set: instUpdate }, { new: true });
    }
    const plan = await loadPlanForInstitution(updatedInst);

    await logAudit({
      actor: req.user?.name || 'Institution Admin',
      actorEmail: req.user?.email,
      actorRole: req.user?.role || 'INSTITUTION_ADMIN',
      action: 'UPDATE_INSTITUTION_SETTINGS',
      resource: `${settings.institutionName} (${settings.institutionCode})`,
      institutionId: tenantId,
      req,
    });

    res.status(200).json({
      success: true,
      message: 'Institutional configuration saved successfully!',
      data: settings,
      branding: buildInstitutionBranding(updatedInst, settings, plan),
    });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(400).json({ success: false, message: 'Institution code is already used by another school.' });
    }
    res.status(500).json({ success: false, message: 'Failed to save settings', error: err.message });
  }
};

// -------------------------------------------------------------
// 6. ACADEMICS OVERVIEW
// -------------------------------------------------------------
exports.getAcademicOverview = async (req, res) => {
  try {
    const departments = await Department.find();
    const students = await Student.find();
    const faculty = await Teacher.find();

    // Group students by gradeClass
    const classMap = {};
    students.forEach((s) => {
      const cls = s.gradeClass || 'Unassigned';
      if (!classMap[cls]) classMap[cls] = { gradeClass: cls, count: 0, sections: new Set() };
      classMap[cls].count++;
      if (s.section) classMap[cls].sections.add(s.section);
    });

    const classesList = Object.values(classMap).map((c) => ({
      gradeClass: c.gradeClass,
      count: c.count,
      sections: Array.from(c.sections).join(', ') || 'A',
    }));

    res.status(200).json({
      success: true,
      data: {
        totalDepartments: departments.length,
        totalClasses: classesList.length,
        totalStudents: students.length,
        totalFaculty: faculty.length,
        departments,
        classes: classesList,
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to fetch academic overview', error: err.message });
  }
};

// -------------------------------------------------------------
// 7. SYSTEM AUDIT LOGS
// -------------------------------------------------------------
exports.getAuditLogs = async (req, res) => {
  try {
    const logs = await AuditLog.find().sort({ createdAt: -1 }).limit(100);
    res.status(200).json({ success: true, count: logs.length, data: logs, logs });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to load audit logs', error: err.message });
  }
};

// -------------------------------------------------------------
// 8. REAL-TIME ANALYTICS STUDIO
// -------------------------------------------------------------
exports.getAnalytics = async (req, res) => {
  try {
    const [
      students,
      teachers,
      payments,
      invoices,
      expenses,
      attendanceRecords,
      examResults,
      routes,
      books,
      bookIssues,
      hostelRooms,
      admissions,
      noticesCount,
      eventsCount,
      leaves,
      allocationsCount,
      assignmentsCount,
      examsCount,
      scholarshipsCount,
      feeStructuresCount,
      activeHostelResidents,
      activeOutpassesCount,
      openHostelComplaintsCount,
      openAdminComplaints,
      approvedParentsCount,
      pendingParentsCount,
      parentMessagesCount,
    ] = await Promise.all([
      Student.find().lean(),
      Teacher.find().lean(),
      FeePayment.find({ status: 'COMPLETED' }).lean(),
      FeeInvoice.find().lean(),
      Expense.find({ status: { $in: ['PAID', 'APPROVED'] } }).lean(),
      Attendance.find().lean(),
      ExamResult.find().lean(),
      TransportRoute.find().lean(),
      Book.find().lean(),
      BookIssue.find().lean(),
      HostelRoom.find().lean(),
      Admission.find().lean(),
      Notice.countDocuments({ status: 'Active' }),
      InstitutionEvent.countDocuments(),
      LeaveRequest.find().lean(),
      TeacherAllocation.countDocuments({ status: 'Active' }),
      Assignment.countDocuments(),
      Exam.countDocuments(),
      Scholarship.countDocuments({ status: 'ACTIVE' }),
      FeeStructure.countDocuments({ isActive: true }),
      HostelAllocation.countDocuments({ status: 'ACTIVE_RESIDENT' }),
      HostelOutpass.countDocuments({ status: { $in: ['PENDING', 'APPROVED'] } }),
      HostelComplaint.countDocuments({ status: { $in: ['OPEN', 'IN_PROGRESS'] } }),
      AdminComplaint.countDocuments({ status: { $in: ['OPEN', 'IN_PROGRESS'] } }),
      User.countDocuments({ role: 'PARENT', parentApproved: true }),
      User.countDocuments({ role: 'PARENT', parentApproved: false }),
      CommunicationMessage.countDocuments(),
    ]);

    const totalRevenue = payments.reduce((sum, p) => sum + (p.amountPaid || 0), 0);
    const totalDues = invoices.reduce((sum, i) => sum + (i.dueAmount || 0), 0);
    const totalExpenses = expenses.reduce((sum, e) => sum + (e.amount || 0), 0);
    const netBalance = totalRevenue - totalExpenses;
    const totalBilled = totalRevenue + totalDues;
    const collectionRate = totalBilled > 0 ? Number(((totalRevenue / totalBilled) * 100).toFixed(1)) : 0;

    const avgExamPercent = examResults.length > 0
      ? Number((examResults.reduce((sum, r) => sum + (r.percentage || 0), 0) / examResults.length).toFixed(1))
      : 0;
    const avgGpa = avgExamPercent > 0 ? Number((avgExamPercent / 10).toFixed(1)) : 0;
    const examPassRate = examResults.length > 0
      ? Math.round((examResults.filter((r) => String(r.status || '').toLowerCase().includes('pass')).length / examResults.length) * 100)
      : 0;

    const presentAtt = attendanceRecords.filter((a) => a.status === 'Present').length;
    const lateAtt = attendanceRecords.filter((a) => a.status === 'Late').length;
    const absentAtt = attendanceRecords.filter((a) => a.status === 'Absent').length;
    const attendanceRate = attendanceRecords.length > 0
      ? Number((((presentAtt + lateAtt) / attendanceRecords.length) * 100).toFixed(1))
      : 0;

    const totalHostelBeds = hostelRooms.reduce((sum, r) => sum + (r.capacity || 0), 0);
    const occupiedHostelBeds = hostelRooms.reduce((sum, r) => sum + (r.occupied || 0), 0);
    const totalBookCopies = books.reduce((sum, b) => sum + (b.totalCopies || 1), 0);
    const totalIssuedBooks = bookIssues.filter((i) => i.status === 'ISSUED').length;
    const totalOverdueBooks = bookIssues.filter((i) => i.status === 'OVERDUE').length;
    const dayScholarsCount = students.filter((s) => s.studentType !== 'Hostel').length;
    const hostelStudentsCount = students.filter((s) => s.studentType === 'Hostel').length;
    const pendingLeaves = leaves.filter((l) => l.status === 'PENDING_APPROVAL').length;
    const approvedLeaves = leaves.filter((l) => l.status === 'APPROVED').length;
    const acceptedAdmissions = admissions.filter((a) => a.status === 'OFFER_ACCEPTED').length;

    // Group students by gradeClass dynamically
    const gradeCounts = {};
    students.forEach((s) => {
      const g = s.gradeClass || 'Unassigned';
      gradeCounts[g] = (gradeCounts[g] || 0) + 1;
    });
    const streamDistribution = Object.entries(gradeCounts).map(([label, count]) => ({
      label,
      count,
      percentage: students.length > 0 ? Number(((count / students.length) * 100).toFixed(1)) : 0,
    }));

    // Group expenses by category dynamically
    const expCounts = {};
    expenses.forEach((e) => {
      const cat = e.category || 'Operational';
      expCounts[cat] = (expCounts[cat] || 0) + (e.amount || 0);
    });
    const budgetBreakdown = Object.entries(expCounts).map(([label, amount]) => ({
      label,
      amount,
      percentage: totalExpenses > 0 ? Number(((amount / totalExpenses) * 100).toFixed(1)) : 0,
    }));

    // Original cross-role ledger summary
    const roleSummaries = [
      {
        role: 'Students',
        primaryMetric: `${students.length} Enrolled`,
        secondaryMetric: `${dayScholarsCount} Day Scholars · ${hostelStudentsCount} Hostel`,
        status: `${attendanceRate}% Attendance`,
      },
      {
        role: 'Parents',
        primaryMetric: `${approvedParentsCount} Linked`,
        secondaryMetric: `${pendingParentsCount} Pending Approval · ${parentMessagesCount} Messages`,
        status: 'Verified Portal Access',
      },
      {
        role: 'Teachers / Faculty',
        primaryMetric: `${teachers.length} Faculty`,
        secondaryMetric: `${allocationsCount} Class Allocations · ${assignmentsCount} Assignments`,
        status: `${examsCount} Exams (${examPassRate}% Pass)`,
      },
      {
        role: 'Accountant (Finance)',
        primaryMetric: `₹${totalRevenue.toLocaleString('en-IN')} Collected`,
        secondaryMetric: `Dues: ₹${totalDues.toLocaleString('en-IN')} · Expenses: ₹${totalExpenses.toLocaleString('en-IN')}`,
        status: `${collectionRate}% Efficiency (${feeStructuresCount} Plans)`,
      },
      {
        role: 'Librarian',
        primaryMetric: `${books.length} Titles (${totalBookCopies} Copies)`,
        secondaryMetric: `${totalIssuedBooks} Issued · ${totalOverdueBooks} Overdue`,
        status: 'Active Catalog',
      },
      {
        role: 'Hostel Warden',
        primaryMetric: `${activeHostelResidents} Residents`,
        secondaryMetric: `${occupiedHostelBeds}/${totalHostelBeds} Beds · ${activeOutpassesCount} Outpasses`,
        status: `${openHostelComplaintsCount} Open Tickets`,
      },
      {
        role: 'Principal & Admin',
        primaryMetric: `${leaves.length} Leave Requests`,
        secondaryMetric: `${pendingLeaves} Pending · ${approvedLeaves} Approved · ${admissions.length} Admissions`,
        status: `${noticesCount} Notices · ${eventsCount} Events`,
      },
      {
        role: 'Transport Routes',
        primaryMetric: `${routes.length} Active Routes`,
        secondaryMetric: `${dayScholarsCount} Eligible Day Scholars`,
        status: `${openAdminComplaints} Open Grievances`,
      },
    ];

    const analyticsCharts = {
      financialComparison: [
        { name: 'Collected', amount: totalRevenue },
        { name: 'Pending Dues', amount: totalDues },
        { name: 'Expenses', amount: totalExpenses },
        { name: 'Net Surplus', amount: Math.max(0, netBalance) },
      ],
      moduleActivity: [
        { module: 'Students', count: students.length },
        { module: 'Faculty', count: teachers.length },
        { module: 'Parents', count: approvedParentsCount },
        { module: 'Library', count: books.length },
        { module: 'Hostel', count: activeHostelResidents },
        { module: 'Exams', count: examsCount },
        { module: 'Leaves', count: leaves.length },
        { module: 'Admissions', count: admissions.length },
      ],
    };

    res.status(200).json({
      success: true,
      data: {
        totalRevenue,
        totalDues,
        totalExpenses,
        netBalance,
        collectionRate,
        totalStudents: students.length,
        dayScholarsCount,
        hostelStudentsCount,
        totalFaculty: teachers.length,
        totalAllocations: allocationsCount,
        totalAssignments: assignmentsCount,
        totalExams: examsCount,
        totalRoutes: routes.length,
        totalBooks: books.length,
        totalBookCopies,
        totalIssuedBooks,
        totalOverdueBooks,
        totalHostelBeds,
        occupiedHostelBeds,
        activeHostelResidents,
        activeOutpassesCount,
        openHostelComplaintsCount,
        totalAdmissions: admissions.length,
        acceptedAdmissions,
        totalNotices: noticesCount,
        totalEvents: eventsCount,
        totalLeaves: leaves.length,
        pendingLeaves,
        approvedLeaves,
        approvedParentsCount,
        pendingParentsCount,
        parentMessagesCount,
        activeScholarshipsCount: scholarshipsCount,
        activeFeeStructuresCount: feeStructuresCount,
        totalInvoicesCount: invoices.length,
        totalPaymentsCount: payments.length,
        openAdminComplaints,
        avgGpa,
        avgExamPercent,
        examPassRate,
        attendanceRate,
        attendanceBreakdown: {
          totalSessions: attendanceRecords.length,
          present: presentAtt,
          late: lateAtt,
          absent: absentAtt,
        },
        streamDistribution,
        budgetBreakdown,
        roleSummaries,
        analyticsCharts,
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to load institutional analytics', error: err.message });
  }
};

// -------------------------------------------------------------
// 9. UNIFIED ROLE-AWARE LIVE SEARCH
// -------------------------------------------------------------
exports.globalSearch = async (req, res) => {
  try {
    const rawQ = String(req.query.q || '').trim();
    const role = req.user?.role || 'STUDENT';
    if (!rawQ || (role === 'SUPER_ADMIN' && !req.tenantId)) {
      return res.status(200).json({
        success: true,
        data: { students: [], teachers: [], books: [], notices: [], departments: [] },
      });
    }

    const regex = { $regex: rawQ.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
    const canViewStudents = ['INSTITUTION_ADMIN', 'PRINCIPAL', 'TEACHER', 'ACCOUNTANT', 'LIBRARIAN', 'WARDEN'].includes(role);

    const [students, teachers, books, notices, departments] = await Promise.all([
      canViewStudents
        ? Student.find({ $or: [{ name: regex }, { studentId: regex }, { rollNo: regex }, { email: regex }] })
            .select('_id studentId name gradeClass section rollNo email studentType')
            .limit(8)
            .lean()
        : Promise.resolve([]),
      Teacher.find({ $or: [{ name: regex }, { email: regex }, { department: regex }, { subject: regex }] })
        .select('_id teacherId name email department subject designation')
        .limit(8)
        .lean(),
      Book.find({ $or: [{ title: regex }, { author: regex }, { isbn: regex }] })
        .select('_id title author isbn availableCopies totalCopies')
        .limit(8)
        .lean(),
      Notice.find({ status: 'Active', $or: [{ title: regex }, { content: regex }, { category: regex }] })
        .select('_id title category priority date audience')
        .limit(8)
        .lean(),
      Department.find({ $or: [{ name: regex }, { code: regex }, { headName: regex }] })
        .select('_id name code headName')
        .limit(6)
        .lean(),
    ]);

    res.status(200).json({
      success: true,
      data: { students, teachers, books, notices, departments },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Search failed', error: err.message });
  }
};
