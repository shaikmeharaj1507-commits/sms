const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const mongoose = require('mongoose');
const User = require('../models/User');
const RefreshSession = require('../models/RefreshSession');
const Institution = require('../models/Institution');
const InstitutionSetting = require('../models/InstitutionSetting');
const SubscriptionPlan = require('../models/SubscriptionPlan');
const Student = require('../models/Student');
const Teacher = require('../models/Teacher');
const { buildInstitutionBranding } = require('../utils/tenantScope');
const { normalizeGradeRange } = require('../utils/gradeScope');
const { loadPlanForInstitution, checkStudentQuota, checkStaffQuota } = require('../middleware/featureMiddleware');

const connectDB = require('../config/db');
const { getAccessSecret, getRefreshSecret } = require('../config/jwt');
const { emitRealtimeEvent } = require('../utils/realtimeEvents');
const { demoStateAt, refreshDemoState } = require('../utils/demoTrial');
const { escapeRegex } = require('../utils/resolveStudentForUser');

const generateTokens = (id, role, sessionId = crypto.randomUUID(), rememberSession = true) => {
  const accessToken = jwt.sign(
    { id, role, sid: sessionId, jti: crypto.randomUUID() },
    getAccessSecret(),
    { expiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '1h' }
  );

  const refreshExpiresIn = rememberSession
    ? (process.env.JWT_REFRESH_EXPIRES_IN || '30d')
    : '1d';

  const refreshToken = jwt.sign(
    { id, role, sid: sessionId, jti: crypto.randomUUID() },
    getRefreshSecret(),
    { expiresIn: refreshExpiresIn }
  );

  return { accessToken, refreshToken, sessionId, rememberSession };
};

const tokenHash = (token) => crypto.createHash('sha256').update(token).digest('hex');
const isWebClient = (req) => String(req.headers['x-client-type'] || '').toLowerCase() === 'web';
const getRefreshCookie = (req) => {
  const cookie = String(req.headers.cookie || '').split(';').map((part) => part.trim()).find((part) => part.startsWith('eduos_refresh_token='));
  return cookie ? decodeURIComponent(cookie.slice('eduos_refresh_token='.length)) : '';
};
const setRefreshCookie = (req, res, token, expiresAt, rememberSession = true) => {
  if (!isWebClient(req)) return;
  res.cookie('eduos_refresh_token', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
    path: '/',
    ...(rememberSession && expiresAt ? { expires: expiresAt } : {}),
  });
};
const clearRefreshCookie = (res) => res.clearCookie('eduos_refresh_token', {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
  path: '/',
});
const createSessionTokens = async (user, role, rememberSession = true) => {
  const tokens = generateTokens(user._id, role, crypto.randomUUID(), rememberSession);
  const decoded = jwt.decode(tokens.refreshToken);
  const expiresAt = new Date(decoded.exp * 1000);
  await RefreshSession.create({
    sessionId: tokens.sessionId,
    userId: user._id,
    institutionId: user.institutionId || null,
    refreshTokenHash: tokenHash(tokens.refreshToken),
    rememberSession: Boolean(rememberSession),
    expiresAt,
  });
  return { ...tokens, expiresAt };
};
const sendTokens = (req, res, tokens) => {
  setRefreshCookie(req, res, tokens.refreshToken, tokens.expiresAt, tokens.rememberSession !== false);
  return {
    token: tokens.accessToken,
    // Always include refreshToken alongside HttpOnly cookie so cross-origin web deployments
    // (e.g. Vercel -> Render) remain persistent even when browsers block third-party cookies.
    refreshToken: tokens.refreshToken,
  };
};

const checkDbConnection = async (res) => {
  if (mongoose.connection.readyState === 1) {
    return true;
  }
  // If connecting (state 2), wait up to 3 seconds for it to finish
  if (mongoose.connection.readyState === 2) {
    for (let i = 0; i < 30; i++) {
      await new Promise(r => setTimeout(r, 100));
      if (mongoose.connection.readyState === 1) return true;
    }
  }
  // If disconnected (state 0), trigger connection and wait
  if (mongoose.connection.readyState === 0) {
    try {
      connectDB().catch(() => {});
      for (let i = 0; i < 25; i++) {
        await new Promise(r => setTimeout(r, 100));
        if (mongoose.connection.readyState === 1) return true;
      }
    } catch (e) {}
  }
  if (mongoose.connection.readyState !== 1) {
    res.status(503).json({
      success: false,
      message: 'Database service is currently reconnecting or unreachable. Please check your network and try again.',
    });
    return false;
  }
  return true;
};

exports.register = async (req, res, next) => {
  try {
    const isReady = await checkDbConnection(res);
    if (!isReady) return;

    let {
      name,
      email,
      password,
      role,
      institutionId,
      institutionCode,
      institutionName,
      gradeRange,
      planCode,
      billingCycle,
      setupKey,
      phone,
    } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Name, email, and password are required to create an account.',
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters long.',
      });
    }

    const userExists = await User.findOne({ email: normalizedEmail });
    if (userExists) {
      return res.status(400).json({
        success: false,
        message: 'An account with this email already exists. Please sign in or use another email.',
      });
    }

    const requestedRole = role ? String(role).toUpperCase().trim() : 'STUDENT';
    if (requestedRole === 'PARENT') {
      return res.status(403).json({
        success: false,
        code: 'PARENT_SELF_REGISTRATION_DISABLED',
        message:
          'Parent accounts cannot self-register. Please ask your Institution Administrator to enter your Parent Email & Password in your child’s Student Details, then sign in on the Login page.',
      });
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
    if (!validRoles.includes(requestedRole)) {
      return res.status(400).json({ success: false, message: `Invalid role '${requestedRole}'.` });
    }

    let resolvedInstitution = null;
    let instId = null;
    let newlyRegisteredSchoolPending = false;

    if (requestedRole === 'SUPER_ADMIN') {
      const superAdminCount = await User.countDocuments({ role: 'SUPER_ADMIN' });
      const configuredKey = process.env.SUPER_ADMIN_SETUP_KEY;
      if (superAdminCount > 0) {
        if (!configuredKey || !setupKey || String(setupKey).trim() !== configuredKey) {
          return res.status(403).json({
            success: false,
            message:
              'A Platform Super Admin is already registered. Provide a valid Platform Setup Key to add another Super Admin.',
          });
        }
      }
    } else if (requestedRole === 'INSTITUTION_ADMIN') {
      const normalizedCode = institutionCode ? String(institutionCode).trim().toUpperCase() : '';
      if (!normalizedCode) {
        return res.status(400).json({
          success: false,
          message: 'Please provide your School / Institution Code to register as Institution Admin.',
        });
      }

      resolvedInstitution = await Institution.findOne({ code: normalizedCode });
      if (resolvedInstitution) {
        const configuredKey = process.env.SUPER_ADMIN_SETUP_KEY;
        if (!configuredKey || !setupKey || String(setupKey).trim() !== configuredKey) {
          return res.status(403).json({
            success: false,
            message: `Institution code '${normalizedCode}' already exists. Each institution manages its own administrator accounts directly.`,
          });
        }
      } else {
        if (!institutionName || !String(institutionName).trim()) {
          return res.status(400).json({
            success: false,
            message: 'Please provide your new School / Institution Name alongside the School Code.',
          });
        }
        const selectedPlan = planCode
          ? await SubscriptionPlan.findOne({ code: String(planCode).trim().toUpperCase(), isActive: true })
          : await SubscriptionPlan.findOne({ isActive: true }).sort({ sortOrder: 1 });
        const cycle = ['MONTHLY', 'YEARLY'].includes(String(billingCycle || '').toUpperCase())
          ? String(billingCycle).toUpperCase()
          : 'MONTHLY';

        const normalizedGradeRange = normalizeGradeRange(gradeRange);
        resolvedInstitution = await Institution.create({
          name: String(institutionName).trim(),
          code: normalizedCode,
          type: 'SCHOOL',
          gradeRange: normalizedGradeRange,
          email: normalizedEmail,
          phone: phone ? String(phone).trim() : '',
          isActive: false,
          suspendedReason: 'Awaiting initial subscription package payment verification by Super Admin.',
          planId: selectedPlan?._id || null,
          planCode: selectedPlan?.code || (planCode ? String(planCode).trim().toUpperCase() : ''),
          planName: selectedPlan?.name || '',
          billingCycle: cycle,
          subscriptionStatus: 'PENDING_PAYMENT',
        });

        await InstitutionSetting.create({
          institutionId: resolvedInstitution._id,
          institutionName: resolvedInstitution.name,
          institutionCode: resolvedInstitution.code,
          gradeRange: normalizedGradeRange,
          contactEmail: normalizedEmail,
          contactPhone: phone ? String(phone).trim() : '',
        });

        newlyRegisteredSchoolPending = true;
      }

      instId = resolvedInstitution._id;
    } else {
      if (institutionCode && String(institutionCode).trim()) {
        resolvedInstitution = await Institution.findOne({
          code: String(institutionCode).trim().toUpperCase(),
        });
      } else if (institutionId && mongoose.Types.ObjectId.isValid(String(institutionId))) {
        resolvedInstitution = await Institution.findById(institutionId);
      } else {
        return res.status(400).json({
          success: false,
          message: 'Please provide your School / Institution Code to register.',
        });
      }

      if (!resolvedInstitution) {
        return res.status(404).json({
          success: false,
          message: 'No institution found for the provided School Code.',
        });
      }

      resolvedInstitution = await refreshDemoState(resolvedInstitution);
      const currentDemoState = demoStateAt(resolvedInstitution);
      if (resolvedInstitution.isActive === false || ['PENDING_REVIEW', 'REJECTED', 'LOCKED'].includes(currentDemoState)) {
        return res.status(403).json({
          success: false,
          code: currentDemoState === 'LOCKED' ? 'DEMO_EXPIRED' : currentDemoState === 'PENDING_REVIEW' ? 'DEMO_PENDING_REVIEW' : currentDemoState === 'REJECTED' ? 'DEMO_APPLICATION_REJECTED' : 'INSTITUTION_SUSPENDED',
          message: 'Registration is closed because this institution access is currently suspended or pending activation.',
        });
      }

      instId = resolvedInstitution._id;

      if (requestedRole === 'STUDENT') {
        const quota = await checkStudentQuota(instId);
        if (!quota.allowed) {
          return res.status(403).json({
            success: false,
            code: 'STUDENT_LIMIT_REACHED',
            message: `Student enrollment limit reached (${quota.currentStudents}/${quota.studentLimit} for ${quota.planName}). Contact your school administration or request a limit extension from Super Admin.`,
          });
        }
      } else if ([
        'TEACHER',
        'TRANSPORT_MANAGER',
        'EXAM_CONTROLLER',
        'RECEPTIONIST',
        'NURSE',
        'SECURITY',
      ].includes(requestedRole)) {
        const quota = await checkStaffQuota(instId);
        if (!quota.allowed) {
          return res.status(403).json({
            success: false,
            code: 'STAFF_LIMIT_REACHED',
            message: `Faculty/Staff limit reached (${quota.currentStaff}/${quota.staffLimit} for ${quota.planName}). Contact your administrator.`,
          });
        }
      }
    }

    const assignedRole = requestedRole;
    const requiresInstitutionApproval = [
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
    ].includes(assignedRole);
    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password,
      role: assignedRole,
      institutionId: instId,
      phone: phone ? phone.trim() : '',
      parentApproved: assignedRole === 'PARENT' ? false : true,
      parentApprovalStatus: assignedRole === 'PARENT' ? 'PENDING' : 'APPROVED',
      accountApprovalStatus: requiresInstitutionApproval ? 'PENDING' : 'APPROVED',
    });

    // Automatically create corresponding Student or Teacher record in MongoDB
    if (assignedRole === 'STUDENT' && !requiresInstitutionApproval) {
      try {
        const studentCount = await Student.countDocuments({ institutionId: instId });
        const uniqueSuffix = Date.now().toString().slice(-4);
        await Student.create({
          studentId: `STU-${1001 + studentCount}-${uniqueSuffix}`,
          name: user.name,
          email: user.email,
          phone: user.phone || '',
          gradeClass: '',
          section: '',
          rollNo: '',
          parentName: '',
          address: '',
          attendancePercent: null,
          status: 'Active',
          institutionId: instId,
        });
      } catch (stuErr) {
        console.warn('[Register] Auto student profile sync:', stuErr.message);
      }
    } else if (assignedRole === 'TEACHER' && !requiresInstitutionApproval) {
      try {
        const teacherCount = await Teacher.countDocuments({ institutionId: instId });
        const uniqueSuffix = Date.now().toString().slice(-4);
        await Teacher.create({
          teacherId: `TCH-${201 + teacherCount}-${uniqueSuffix}`,
          name: user.name,
          email: user.email,
          department: 'General',
          phone: user.phone || 'Not specified',
          designation: 'Faculty',
          status: 'Active',
          institutionId: instId,
        });
      } catch (tchErr) {
        console.warn('[Register] Auto teacher profile sync:', tchErr.message);
      }
    }

    if (assignedRole === 'PARENT') {
      emitRealtimeEvent({
        event: 'parent_approval_updated',
        roles: ['PRINCIPAL', 'INSTITUTION_ADMIN', 'ADMIN'],
        institutionId: instId,
        data: {
          action: 'PARENT_REGISTERED',
          parentId: user._id,
          parentName: user.name,
          parentEmail: user.email,
          institutionId: instId ? String(instId) : null,
        },
      });
    }

    if (requiresInstitutionApproval) {
      emitRealtimeEvent({
        event: 'account_approval_updated',
        roles: ['INSTITUTION_ADMIN'],
        institutionId: instId,
        data: {
          action: 'ACCOUNT_REGISTERED',
          accountId: user._id,
          accountName: user.name,
          accountEmail: user.email,
          accountRole: user.role,
          institutionId: instId ? String(instId) : null,
        },
      });
    }

    const instSetting = instId ? await InstitutionSetting.findOne({ institutionId: instId }) : null;
    const branding = resolvedInstitution ? buildInstitutionBranding(resolvedInstitution, instSetting) : null;

    if (newlyRegisteredSchoolPending || (resolvedInstitution && resolvedInstitution.isActive === false)) {
      return res.status(201).json({
        success: true,
        pendingActivation: true,
        message: `School '${resolvedInstitution.name}' (${resolvedInstitution.code}) & Admin account registered! Awaiting Super Admin subscription payment verification to activate portal access.`,
        institution: branding,
        user: {
          _id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
          institutionId: user.institutionId,
          institution: branding,
          isActive: user.isActive,
        },
      });
    }

    if (requiresInstitutionApproval) {
      return res.status(201).json({
        success: true,
        pendingApproval: true,
        message: `Your ${assignedRole.replace('_', ' ').toLowerCase()} account request was sent to ${resolvedInstitution?.name || 'your institution'}. You can sign in after the Institution Administrator approves it.`,
        institution: branding,
        user: {
          _id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
          institutionId: user.institutionId,
          institution: branding,
          accountApprovalStatus: user.accountApprovalStatus,
          isActive: user.isActive,
        },
      });
    }

    const tokens = await createSessionTokens(user, user.role);

    return res.status(201).json({
      success: true,
      pendingActivation: false,
      message:
        assignedRole === 'PARENT'
          ? 'Parent profile created! Awaiting Principal & Admin approval for portal access.'
          : 'Account created successfully!',
      ...sendTokens(req, res, tokens),
      institution: branding,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        institutionId: user.institutionId,
        institution: branding,
        parentApproved: user.parentApproved !== false,
        parentApprovalStatus:
          user.parentApprovalStatus || (user.parentApproved !== false ? 'APPROVED' : 'PENDING'),
        accountApprovalStatus: user.accountApprovalStatus || 'APPROVED',
        isActive: user.isActive,
      },
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({
        success: false,
        message: 'An account with this email already exists. Please sign in or use another email.',
      });
    }
    next(error);
  }
};

exports.login = async (req, res, next) => {
  try {
    const isReady = await checkDbConnection(res);
    if (!isReady) return;

    const { email, password, rememberSession } = req.body;
    const persistSession = rememberSession !== false;

    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Please provide both email and password.' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail }).select('+password');
    if (!user || !(await user.matchPassword(password))) {
      return res.status(401).json({ success: false, message: 'Invalid credentials. Please verify your email and password.' });
    }

    if (user.accountApprovalStatus === 'PENDING') {
      return res.status(403).json({
        success: false,
        code: 'ACCOUNT_PENDING_APPROVAL',
        message: 'Your account is awaiting approval from your Institution Administrator.',
      });
    }
    if (user.accountApprovalStatus === 'REJECTED') {
      return res.status(403).json({
        success: false,
        code: 'ACCOUNT_APPROVAL_REJECTED',
        message: user.accountApprovalRemark || 'Your account request was not approved. Contact your Institution Administrator.',
      });
    }

    const effectiveRole = user.role;

    if (effectiveRole === 'PARENT') {
      if (!user.institutionId) {
        return res.status(403).json({
          success: false,
          code: 'PARENT_EMAIL_NOT_LINKED',
          message:
            'No student record is linked to this Parent email. Please ask your Institution Administrator to configure your Parent Email & Password in your child’s Student Details.',
        });
      }
      const matchedStudent = await Student.findOne({
        institutionId: user.institutionId,
        parentEmail: { $regex: new RegExp(`^${escapeRegex(normalizedEmail)}$`, 'i') },
      });
      if (!matchedStudent) {
        return res.status(403).json({
          success: false,
          code: 'PARENT_EMAIL_NOT_LINKED',
          message:
            'This Parent email does not match any enrolled student record. Ask your Institution Administrator to add your Parent Email & Password inside your child’s Student Details.',
        });
      }

      let userUpdated = false;
      if (String(user.linkedStudentId || '') !== String(matchedStudent._id)) {
        user.linkedStudentId = matchedStudent._id;
        userUpdated = true;
      }
      if ((user.linkedStudentEmail || '').toLowerCase() !== (matchedStudent.email || '').toLowerCase()) {
        user.linkedStudentEmail = (matchedStudent.email || '').toLowerCase();
        userUpdated = true;
      }
      if (user.parentApproved !== true || user.parentApprovalStatus !== 'APPROVED' || user.accountApprovalStatus !== 'APPROVED') {
        user.parentApproved = true;
        user.parentApprovalStatus = 'APPROVED';
        user.accountApprovalStatus = 'APPROVED';
        userUpdated = true;
      }
      if (userUpdated) {
        await user.save();
      }
      if (String(matchedStudent.parentUserId || '') !== String(user._id)) {
        matchedStudent.parentUserId = user._id;
        await matchedStudent.save().catch(() => {});
      }
    }

    let institution = null;
    let branding = null;
    if (effectiveRole !== 'SUPER_ADMIN') {
      if (!user.institutionId) {
        return res.status(403).json({
          success: false,
          code: 'NO_INSTITUTION',
          message: 'Your account is not assigned to an active institution.',
        });
      }
      institution = await Institution.findById(user.institutionId);
      if (!institution) {
        return res.status(403).json({
          success: false,
          code: 'INSTITUTION_NOT_FOUND',
          message: 'Your assigned institution could not be found.',
        });
      }
      institution = await refreshDemoState(institution);
      const lifecycle = demoStateAt(institution);
      if (lifecycle === 'PENDING_REVIEW') {
        return res.status(403).json({ success: false, code: 'DEMO_PENDING_REVIEW', message: 'Your demo request is awaiting Super Admin approval. The 30-day trial starts after approval.' });
      }
      if (lifecycle === 'REJECTED') {
        return res.status(403).json({ success: false, code: 'DEMO_APPLICATION_REJECTED', message: institution.demoReviewNote || 'Your demo request was not approved.' });
      }
      if (lifecycle === 'LOCKED') {
        return res.status(403).json({ success: false, code: 'DEMO_EXPIRED', message: 'The demo and 5-day grace period have ended. Contact the platform administrator to restore access.' });
      }
      if (institution.isActive === false && lifecycle !== 'GRACE') {
        return res.status(403).json({
          success: false,
          code: 'INSTITUTION_SUSPENDED',
          message:
            institution.suspendedReason ||
            'Access to this institution has been suspended by the platform administrator.',
        });
      }
      const [setting, plan] = await Promise.all([
        InstitutionSetting.findOne({ institutionId: institution._id }),
        loadPlanForInstitution(institution),
      ]);
      branding = buildInstitutionBranding(institution, setting, plan);
    }

    if (!user.isActive) {
      return res.status(403).json({ success: false, message: 'Your account has been deactivated. Please contact your administrator.' });
    }

    // Ensure student record exists only for STUDENT user (never auto-create/leak for unapproved PARENT)
    if (effectiveRole === 'STUDENT') {
      const existingStudent = await Student.findOne({
        email: user.email,
        institutionId: user.institutionId,
      });
      if (!existingStudent) {
        const studentCount = await Student.countDocuments({ institutionId: user.institutionId });
        const uniqueSuffix = Date.now().toString().slice(-4);
        await Student.create({
          studentId: `STU-${1001 + studentCount}-${uniqueSuffix}`,
          name: user.name,
          email: user.email,
          phone: user.phone || '',
          gradeClass: '',
          section: '',
          rollNo: '',
          parentName: '',
          address: '',
          attendancePercent: null,
          status: 'Active',
          institutionId: user.institutionId,
        }).catch(() => {});
      }
    }

    const tokens = await createSessionTokens(user, effectiveRole, persistSession);

    return res.status(200).json({
      success: true,
      message: 'Login successful',
      ...sendTokens(req, res, tokens),
      institution: branding,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: effectiveRole,
        studentEmail: effectiveRole === 'PARENT' ? (user.linkedStudentEmail || '') : user.email,
        linkedStudentId: user.linkedStudentId || null,
        parentApproved: user.parentApproved !== false,
        parentApprovalStatus:
          user.parentApprovalStatus || (user.parentApproved !== false ? 'APPROVED' : 'PENDING'),
        accountApprovalStatus: user.accountApprovalStatus || 'APPROVED',
        institutionId: user.institutionId,
        institution: branding,
        isActive: user.isActive,
      },
    });
  } catch (error) {
    next(error);
  }
};

exports.refreshToken = async (req, res, next) => {
  try {
    const isReady = await checkDbConnection(res);
    if (!isReady) return;

    const refreshToken = req.body.refreshToken || getRefreshCookie(req);
    if (!refreshToken) {
      return res.status(400).json({ success: false, message: 'Refresh token is required' });
    }

    const decoded = jwt.verify(refreshToken, getRefreshSecret());
    if (!decoded.sid) return res.status(401).json({ success: false, message: 'Refresh session is invalid or expired.' });

    const user = await User.findById(decoded.id);
    if (!user || !user.isActive) {
      return res.status(401).json({ success: false, message: 'User no longer exists or is inactive' });
    }
    if (user.accountApprovalStatus === 'PENDING' || user.accountApprovalStatus === 'REJECTED') {
      return res.status(403).json({
        success: false,
        code: user.accountApprovalStatus === 'PENDING' ? 'ACCOUNT_PENDING_APPROVAL' : 'ACCOUNT_APPROVAL_REJECTED',
        message: user.accountApprovalStatus === 'PENDING'
          ? 'Your account is awaiting approval from your Institution Administrator.'
          : user.accountApprovalRemark || 'Your account request was not approved. Contact your Institution Administrator.',
      });
    }

    if (user.role === 'PARENT') {
      const hasLinkedStudent = user.institutionId
        ? await Student.exists({
            institutionId: user.institutionId,
            parentEmail: { $regex: new RegExp(`^${escapeRegex(user.email || '')}$`, 'i') },
          })
        : null;
      if (!hasLinkedStudent) {
        return res.status(403).json({
          success: false,
          code: 'PARENT_EMAIL_NOT_LINKED',
          message:
            'This Parent email does not match any enrolled student record. Ask your Institution Administrator to configure your Parent Email in Student Details.',
        });
      }
    }

    if (user.role !== 'SUPER_ADMIN') {
      let inst = user.institutionId ? await Institution.findById(user.institutionId) : null;
      if (inst) inst = await refreshDemoState(inst);
      const lifecycle = demoStateAt(inst);
      if (lifecycle === 'PENDING_REVIEW') return res.status(403).json({ success: false, code: 'DEMO_PENDING_REVIEW', message: 'Your institution demo request is awaiting Super Admin review.' });
      if (lifecycle === 'LOCKED') return res.status(403).json({ success: false, code: 'DEMO_EXPIRED', message: 'The demo and grace period have ended. Contact the platform administrator to restore access.' });
      if (!inst || (inst.isActive === false && lifecycle !== 'GRACE')) {
        return res.status(403).json({
          success: false,
          code: 'INSTITUTION_SUSPENDED',
          message: 'Institution access is suspended or unavailable.',
        });
      }
    }

    const session = await RefreshSession.findOne({
      sessionId: decoded.sid,
      userId: user._id,
      revokedAt: null,
      expiresAt: { $gt: new Date() },
    }).select('+refreshTokenHash +previousRefreshTokenHash');
    if (!session) return res.status(401).json({ success: false, message: 'Refresh session is invalid or expired.' });

    const presentedHash = tokenHash(refreshToken);
    const isCurrentToken = presentedHash === session.refreshTokenHash;
    const isWithinRotationGrace =
      Boolean(session.previousRefreshTokenHash) &&
      presentedHash === session.previousRefreshTokenHash &&
      Boolean(session.rotatedAt) &&
      Date.now() - new Date(session.rotatedAt).getTime() < 30_000;

    if (!isCurrentToken && !isWithinRotationGrace) {
      return res.status(401).json({ success: false, message: 'Refresh token is invalid or has already been rotated.' });
    }

    const rememberSession = session.rememberSession !== false;
    const tokens = generateTokens(user._id, user.role, session.sessionId, rememberSession);
    const refreshedToken = jwt.decode(tokens.refreshToken);
    const expiresAt = new Date(refreshedToken.exp * 1000);
    const rotation = await RefreshSession.updateOne(
      {
        _id: session._id,
        revokedAt: null,
        $or: [
          { refreshTokenHash: presentedHash },
          { previousRefreshTokenHash: presentedHash },
        ],
      },
      {
        $set: {
          previousRefreshTokenHash: isCurrentToken
            ? session.refreshTokenHash
            : session.previousRefreshTokenHash,
          refreshTokenHash: tokenHash(tokens.refreshToken),
          rotatedAt: isCurrentToken ? new Date() : session.rotatedAt,
          expiresAt,
        },
      }
    );
    if (rotation.modifiedCount !== 1) {
      return res.status(401).json({ success: false, message: 'Refresh session has already been rotated.' });
    }
    const authTokens = { ...tokens, expiresAt };
    res.status(200).json({
      success: true,
      ...sendTokens(req, res, authTokens),
    });
  } catch (error) {
    res.status(401).json({ success: false, message: 'Invalid refresh token' });
  }
};

exports.logout = async (req, res, next) => {
  try {
    if (req.authSessionId) {
      await RefreshSession.updateOne(
        { sessionId: req.authSessionId, userId: req.user._id, revokedAt: null },
        { $set: { revokedAt: new Date() } }
      );
    }
    clearRefreshCookie(res);
    return res.status(200).json({ success: true, message: 'Signed out successfully.' });
  } catch (error) {
    next(error);
  }
};

exports.getMe = async (req, res, next) => {
  try {
    const isReady = await checkDbConnection(res);
    if (!isReady) return;

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    const userObj = user.toObject();
    if (req.user && req.user.role) {
      userObj.role = req.user.role;
    }
    if (req.user && req.user.studentEmail) {
      userObj.studentEmail = req.user.studentEmail;
    }

    let branding = null;
    if (userObj.role !== 'SUPER_ADMIN' && user.institutionId) {
      const inst = req.institution || (await Institution.findById(user.institutionId));
      const [setting, plan] = await Promise.all([
        InstitutionSetting.findOne({ institutionId: user.institutionId }),
        loadPlanForInstitution(inst),
      ]);
      if (inst) {
        branding = buildInstitutionBranding(inst, setting, plan);
      }
    }
    userObj.institution = branding;

    res.status(200).json({
      success: true,
      user: userObj,
      institution: branding,
    });
  } catch (error) {
    next(error);
  }
};

exports.forgotPassword = async (req, res, next) => {
  try {
    const isReady = await checkDbConnection(res);
    if (!isReady) return;

    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ success: false, message: 'Please provide your registered email address.' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const crypto = require('crypto');
    const resetToken = crypto.randomBytes(20).toString('hex');

    const user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      return res.status(200).json({
        success: true,
        message: 'If an account with that email exists, reset instructions have been sent.',
      });
    }

    await User.updateOne(
      { _id: user._id },
      {
        resetPasswordToken: resetToken,
        resetPasswordExpires: Date.now() + 3600000,
      }
    );

    const responsePayload = {
      success: true,
      message: 'Password reset link sent to your email address.',
    };
    if (process.env.NODE_ENV !== 'production') {
      responsePayload.resetToken = resetToken;
    }

    return res.status(200).json(responsePayload);
  } catch (error) {
    next(error);
  }
};

exports.resetPassword = async (req, res, next) => {
  try {
    const isReady = await checkDbConnection(res);
    if (!isReady) return;

    const { token, newPassword } = req.body;
    if (!token || !newPassword) {
      return res.status(400).json({ success: false, message: 'Reset token and new password are required.' });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({ success: false, message: 'Password must be at least 6 characters long.' });
    }

    const user = await User.findOne({
      resetPasswordToken: token,
      resetPasswordExpires: { $gt: Date.now() },
    });

    if (!user) {
      return res.status(400).json({ success: false, message: 'Invalid or expired password reset token. Please request a new link.' });
    }

    user.password = newPassword;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;
    await user.save();
    await RefreshSession.updateMany({ userId: user._id, revokedAt: null }, { $set: { revokedAt: new Date() } });

    return res.status(200).json({
      success: true,
      message: 'Password reset successfully! You may now log in with your new password.',
    });
  } catch (error) {
    next(error);
  }
};

exports.updateProfile = async (req, res, next) => {
  try {
    const isReady = await checkDbConnection(res);
    if (!isReady) return;

    const { name, phone, currentPassword, newPassword } = req.body;

    const user = await User.findById(req.user._id).select('+password');
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    if (name) user.name = name;
    if (phone) user.phone = phone;

    if (newPassword) {
      if (!currentPassword) {
        return res.status(400).json({ success: false, message: 'Current password required to set new password' });
      }
      const isMatch = await user.matchPassword(currentPassword);
      if (!isMatch) {
        return res.status(400).json({ success: false, message: 'Current password is incorrect' });
      }
      user.password = newPassword;
    }

    await user.save();
    if (newPassword) {
      await RefreshSession.updateMany({ userId: user._id, revokedAt: null }, { $set: { revokedAt: new Date() } });
    }

    // Sync student profile if role is STUDENT
    if (user.role === 'STUDENT') {
      await Student.findOneAndUpdate(
        { email: user.email },
        { ...(name ? { name } : {}), ...(phone ? { phone } : {}) }
      ).catch(() => {});
    }

    res.status(200).json({
      success: true,
      message: 'Profile updated successfully',
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        phone: user.phone,
      }
    });
  } catch (error) {
    next(error);
  }
};
