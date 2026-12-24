const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const Institution = require('../models/Institution');
const InstitutionSetting = require('../models/InstitutionSetting');
const PlatformSetting = require('../models/PlatformSetting');
const SubscriptionPlan = require('../models/SubscriptionPlan');
const RefreshSession = require('../models/RefreshSession');
const User = require('../models/User');
const Student = require('../models/Student');
const Teacher = require('../models/Teacher');
const { getAccessSecret } = require('../config/jwt');
const { buildInstitutionBranding, getTenantId, requireTenantId } = require('../utils/tenantScope');
const { normalizeGradeRange } = require('../utils/gradeScope');
const { resolveInstitutionEntitlements, ALL_FEATURE_KEYS } = require('../utils/planEntitlements');
const { checkStudentQuota, checkStaffQuota, loadPlanForInstitution } = require('../middleware/featureMiddleware');
const { logAudit } = require('../utils/auditLogger');
const { realtimeEmitter, emitRealtimeEvent } = require('../utils/realtimeEvents');
const { demoStateAt, refreshDemoState } = require('../utils/demoTrial');
const { DEMO_POLICY_VERSION, DEMO_POLICY } = require('../utils/demoTerms');

const ensureInstitutionSettings = async (institution) => {
  if (!institution?._id) return null;
  let setting = await InstitutionSetting.findOne({ institutionId: institution._id });
  if (!setting) {
    setting = await InstitutionSetting.create({
      institutionId: institution._id,
      institutionName: institution.name || '',
      institutionCode: institution.code || '',
      logo: institution.logo || '',
      address: institution.address || '',
      contactPhone: institution.phone || '',
      contactEmail: institution.email || '',
      website: institution.website || '',
      affiliation: institution.affiliation || '',
    });
  }
  return setting;
};

exports.verifyInstitutionCode = async (req, res, next) => {
  try {
    const code = String(req.params.code || '').trim().toUpperCase();
    if (!code) {
      return res.status(400).json({ success: false, message: 'Institution code is required.' });
    }

    let institution = await Institution.findOne({ code });
    if (!institution) {
      return res.status(404).json({ success: false, message: `No institution found with code '${code}'.` });
    }

    institution = await refreshDemoState(institution);
    if (institution.isActive === false || ['PENDING_REVIEW', 'REJECTED', 'LOCKED'].includes(demoStateAt(institution))) {
      return res.status(403).json({
        success: false,
        code: 'INSTITUTION_SUSPENDED',
        message: 'Access for this institution is currently suspended.',
      });
    }

    const setting = await InstitutionSetting.findOne({ institutionId: institution._id });
    const branding = buildInstitutionBranding(institution, setting);

    res.status(200).json({
      success: true,
      institution: {
        _id: institution._id,
        name: branding.name,
        code: branding.code,
        type: branding.type,
        logo: branding.logo,
        campusImage: branding.campusImage,
        address: branding.address,
      },
    });
  } catch (error) {
    next(error);
  }
};

exports.getPublicInstitutions = async (req, res, next) => {
  try {
    const candidates = await Institution.find({ isActive: { $ne: false } }).sort({ name: 1 });
    const institutions = [];
    for (let institution of candidates) {
      institution = await refreshDemoState(institution);
      if (['PENDING_REVIEW', 'REJECTED', 'LOCKED'].includes(demoStateAt(institution))) continue;
      institutions.push({ _id: institution._id, name: institution.name, code: institution.code, type: institution.type, logo: institution.logo, address: institution.address });
    }

    res.status(200).json({
      success: true,
      count: institutions.length,
      institutions,
    });
  } catch (error) {
    next(error);
  }
};

exports.getMyEntitlements = async (req, res, next) => {
  try {
    const instId = getTenantId(req) || req.user?.institutionId;
    if (!instId) {
      return res.status(200).json({
        success: true,
        gradeRange: '1-10',
        entitlements: null,
        quota: null,
      });
    }
    const inst = await refreshDemoState(req.institution || (await Institution.findById(instId)));
    if (!inst) {
      return res.status(404).json({ success: false, message: 'Institution not found.' });
    }
    const [plan, studentQuota, staffQuota] = await Promise.all([
      loadPlanForInstitution(inst),
      checkStudentQuota(inst),
      checkStaffQuota(inst),
    ]);
    const entitlements = resolveInstitutionEntitlements(inst, plan);
    const effectiveDemoStatus = demoStateAt(inst);
    const effectiveDemoEnd = inst.demoStatus === 'LOCKED' && inst.demoManualUnlockUntil ? inst.demoManualUnlockUntil : (effectiveDemoStatus === 'GRACE' ? inst.demoGraceEndsAt : inst.demoEndsAt);
    res.status(200).json({
      success: true,
      gradeRange: normalizeGradeRange(inst.gradeRange),
      entitlements,
      demo: ['ACTIVE', 'GRACE'].includes(effectiveDemoStatus) ? {
        status: effectiveDemoStatus,
        startsAt: inst.demoStartsAt,
        endsAt: inst.demoEndsAt,
        graceEndsAt: effectiveDemoEnd,
        remainingMs: Math.max(0, (effectiveDemoEnd)?.getTime?.() - Date.now() || 0),
      } : null,
      subscriptionRequest: inst.subscriptionRequestedAt ? { planCode: inst.subscriptionRequestedPlanCode, billingCycle: inst.subscriptionRequestedBillingCycle, requestedAt: inst.subscriptionRequestedAt } : null,
      subscriptionRequest: inst.subscriptionRequestedAt ? { planCode: inst.subscriptionRequestedPlanCode, billingCycle: inst.subscriptionRequestedBillingCycle, requestedAt: inst.subscriptionRequestedAt } : null,
      quota: {
        ...studentQuota,
        currentStaff: staffQuota.currentStaff,
        staffLimit: staffQuota.staffLimit,
      },
    });
  } catch (err) {
    next(err);
  }
};

exports.requestDemo = async (req, res, next) => {
  let createdInstitution = null;
  let createdUser = null;
  try {
    const { institutionName, institutionCode, type = 'SCHOOL', gradeRange = '1-10', address = '', phone = '', email, website = '', affiliation = '', name, adminEmail, password, policyVersion, privacyAccepted, demoTermsAccepted, representativeConfirmed } = req.body || {};
    const cleanName = String(institutionName || '').trim();
    const cleanCode = String(institutionCode || '').trim().toUpperCase();
    const cleanEmail = String(adminEmail || email || '').trim().toLowerCase();
    const cleanAdminName = String(name || '').trim();
    if (!cleanName || !/^[A-Z0-9][A-Z0-9-]{2,49}$/.test(cleanCode) || !cleanEmail || !cleanAdminName || typeof password !== 'string' || password.length < 8) {
      return res.status(400).json({ success: false, message: 'Institution details, administrator name/email, and a password of at least 8 characters are required.' });
    }
    if (!['SCHOOL', 'COLLEGE'].includes(String(type).toUpperCase())) return res.status(400).json({ success: false, message: 'Institution type is invalid.' });
    if (policyVersion !== DEMO_POLICY_VERSION || privacyAccepted !== true || demoTermsAccepted !== true || representativeConfirmed !== true) {
      return res.status(400).json({ success: false, code: 'DEMO_POLICY_ACCEPTANCE_REQUIRED', message: 'Review the current privacy notice and demo terms, then confirm each required checkbox before submitting.' });
    }
    if (await Institution.exists({ code: cleanCode })) return res.status(409).json({ success: false, message: 'This institution code is already registered.' });
    if (await User.exists({ email: cleanEmail })) return res.status(409).json({ success: false, message: 'This administrator email already has an account.' });

    createdInstitution = await Institution.create({
      name: cleanName, code: cleanCode, type: String(type).toUpperCase(), gradeRange: normalizeGradeRange(gradeRange),
      address: String(address).trim(), phone: String(phone).trim(), email: cleanEmail, website: String(website).trim(), affiliation: String(affiliation).trim(),
      isActive: false, suspendedReason: 'Demo application is awaiting Super Admin review.', billingCycle: 'TRIAL', subscriptionStatus: 'PENDING_PAYMENT',
      demoStatus: 'PENDING_REVIEW', demoAppliedAt: new Date(), demoPolicyVersion: DEMO_POLICY_VERSION, demoPolicyAcceptedAt: new Date(),
      demoPolicySnapshot: DEMO_POLICY.map((section) => ({ ...section })),
      demoPrivacyAccepted: true, demoTermsAccepted: true, demoRepresentativeConfirmed: true,
    });
    await InstitutionSetting.create({ institutionId: createdInstitution._id, institutionName: createdInstitution.name, institutionCode: createdInstitution.code,
      gradeRange: normalizeGradeRange(gradeRange), address: String(address).trim(), contactEmail: cleanEmail, contactPhone: String(phone).trim(), website: String(website).trim(), affiliation: String(affiliation).trim() });
    createdUser = await User.create({ name: cleanAdminName, email: cleanEmail, password, role: 'INSTITUTION_ADMIN', institutionId: createdInstitution._id, phone: String(phone).trim(), accountApprovalStatus: 'APPROVED', isActive: false });
    await logAudit({ action: 'DEMO_APPLICATION_SUBMITTED', actor: null, resource: `Demo application submitted for ${createdInstitution.name} (${createdInstitution.code}); accepted policy ${DEMO_POLICY_VERSION}`, institutionId: createdInstitution._id, req }).catch(() => {});
    return res.status(201).json({ success: true, pendingReview: true, message: 'Your 30-day demo request was submitted. Portal access starts only after Super Admin approval.', application: { institutionName: createdInstitution.name, institutionCode: createdInstitution.code, status: createdInstitution.demoStatus } });
  } catch (error) {
    if (createdUser?._id) await User.deleteOne({ _id: createdUser._id }).catch(() => {});
    if (createdInstitution?._id) {
      await InstitutionSetting.deleteOne({ institutionId: createdInstitution._id }).catch(() => {});
      await Institution.deleteOne({ _id: createdInstitution._id }).catch(() => {});
    }
    if (error?.code === 11000) return res.status(409).json({ success: false, message: 'The institution code or administrator email is already registered.' });
    next(error);
  }
};

exports.reviewDemo = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(String(req.params.id))) return res.status(400).json({ success: false, message: 'Invalid institution ID.' });
    const decision = String(req.body?.decision || '').toUpperCase();
    const note = String(req.body?.note || '').trim().slice(0, 1000);
    if (!['APPROVE', 'REJECT'].includes(decision)) return res.status(400).json({ success: false, message: 'Decision must be APPROVE or REJECT.' });
    const now = new Date();
    const fields = { demoReviewedAt: now, demoReviewedBy: req.user._id, demoReviewNote: note };
    if (decision === 'APPROVE') {
      const startsAt = now;
      const endsAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
      Object.assign(fields, { demoStatus: 'ACTIVE', demoApprovedAt: now, demoApprovedBy: req.user._id, demoStartsAt: startsAt, demoEndsAt: endsAt,
        demoGraceEndsAt: new Date(endsAt.getTime() + 5 * 24 * 60 * 60 * 1000), demoReminderKeys: [], billingCycle: 'TRIAL', subscriptionStatus: 'TRIAL', isActive: true, suspendedReason: '' });
      await User.updateMany({ institutionId: req.params.id, role: 'INSTITUTION_ADMIN' }, { $set: { isActive: true, accountApprovalStatus: 'APPROVED' } }, { bypassTenantFilter: true });
    } else {
      Object.assign(fields, { demoStatus: 'REJECTED', isActive: false, suspendedReason: note || 'Demo application was not approved.' });
    }
    const institution = await Institution.findOneAndUpdate(
      { _id: req.params.id, demoStatus: 'PENDING_REVIEW' },
      { $set: fields },
      { new: true, runValidators: true }
    );
    if (!institution) {
      const exists = await Institution.exists({ _id: req.params.id });
      return res.status(exists ? 409 : 404).json({ success: false, message: exists ? 'This demo application has already been reviewed.' : 'Institution not found.' });
    }
    if (decision === 'REJECT') {
      await User.updateMany({ institutionId: institution._id }, { $set: { isActive: false } }, { bypassTenantFilter: true });
    }
    await logAudit({ action: decision === 'APPROVE' ? 'DEMO_APPLICATION_APPROVED' : 'DEMO_APPLICATION_REJECTED', actor: req.user, resource: `${decision} demo application for ${institution.name} (${institution.code})`, institutionId: institution._id, req }).catch(() => {});
    return res.status(200).json({ success: true, message: decision === 'APPROVE' ? 'Demo approved. The 30-day trial has started.' : 'Demo application rejected.', institution });
  } catch (error) { next(error); }
};

exports.unlockDemo = async (req, res, next) => {
  try {
    const institution = await Institution.findById(req.params.id);
    if (!institution) return res.status(404).json({ success: false, message: 'Institution not found.' });
    if (institution.demoStatus !== 'LOCKED') return res.status(409).json({ success: false, message: 'Only a locked demo institution can use the temporary demo unlock action.' });
    const days = Math.min(30, Math.max(1, Number(req.body?.days) || 1));
    const reason = String(req.body?.reason || '').trim().slice(0, 1000);
    if (!reason) return res.status(400).json({ success: false, message: 'A reason is required to unlock institution access.' });
    institution.demoStatus = 'LOCKED';
    institution.demoManualUnlockUntil = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
    institution.demoManualUnlockReason = reason;
    institution.isActive = true;
    institution.suspendedReason = '';
    await institution.save();
    await logAudit({ action: 'DEMO_TENANT_MANUALLY_UNLOCKED', actor: req.user, resource: `${institution.name} unlocked for ${days} day(s): ${reason}`, institutionId: institution._id, req }).catch(() => {});
    return res.status(200).json({ success: true, message: `Institution access unlocked for ${days} day(s).`, institution });
  } catch (error) { next(error); }
};

exports.requestSubscription = async (req, res, next) => {
  try {
    const institution = req.institution;
    const { planCode, billingCycle, note = '' } = req.body || {};
    const cycle = String(billingCycle || '').toUpperCase();
    if (!institution || req.user?.role !== 'INSTITUTION_ADMIN') return res.status(403).json({ success: false, message: 'Only the institution administrator can request a subscription.' });
    if (!['ACTIVE', 'GRACE'].includes(demoStateAt(institution))) return res.status(409).json({ success: false, message: 'Subscription requests are available only during the demo and grace periods.' });
    if (!['MONTHLY', 'YEARLY'].includes(cycle)) return res.status(400).json({ success: false, message: 'Choose a monthly or yearly billing cycle.' });
    const plan = await SubscriptionPlan.findOne({ code: String(planCode || '').trim().toUpperCase(), isActive: true });
    if (!plan) return res.status(404).json({ success: false, message: 'The selected active subscription plan was not found.' });
    institution.subscriptionRequestedPlanId = plan._id;
    institution.subscriptionRequestedPlanCode = plan.code;
    institution.subscriptionRequestedBillingCycle = cycle;
    institution.subscriptionRequestedAt = new Date();
    institution.subscriptionRequestNote = String(note).trim().slice(0, 1000);
    await institution.save();
    realtimeEmitter.emit('realtime_event', { event: 'subscription_request_updated', roles: ['SUPER_ADMIN'], emails: [], institutionId: institution._id, data: { institutionId: String(institution._id), institutionName: institution.name, planCode: plan.code, billingCycle: cycle } });
    await logAudit({ action: 'INSTITUTION_SUBSCRIPTION_REQUESTED', actor: req.user, resource: `${institution.name} requested ${plan.name} ${cycle}`, institutionId: institution._id, req }).catch(() => {});
    return res.status(200).json({ success: true, message: 'Plan request sent to Super Admin for payment instructions and verification.', requested: { planCode: plan.code, planName: plan.name, billingCycle: cycle, requestedAt: institution.subscriptionRequestedAt } });
  } catch (error) { next(error); }
};

exports.getInstitutions = async (req, res, next) => {
  try {
    if (req.user?.role !== 'SUPER_ADMIN') {
      const ownInst = req.institution || (await Institution.findById(req.user?.institutionId));
      if (!ownInst) {
        return res.status(200).json({ success: true, count: 0, institutions: [] });
      }
      const [setting, plan] = await Promise.all([
        ensureInstitutionSettings(ownInst),
        loadPlanForInstitution(ownInst),
      ]);
      return res.status(200).json({
        success: true,
        count: 1,
        institutions: [{ ...ownInst.toObject(), branding: buildInstitutionBranding(ownInst, setting, plan) }],
      });
    }

    const institutions = await Institution.find().sort({ createdAt: -1 });
    const instIds = institutions.map((i) => i._id);

    const [settings, studentCounts, teacherCounts, userCounts, adminUsers, allPlans] = await Promise.all([
      InstitutionSetting.find({ institutionId: { $in: instIds } }),
      Student.aggregate([{ $match: { institutionId: { $in: instIds } } }, { $group: { _id: '$institutionId', count: { $sum: 1 } } }]),
      Teacher.aggregate([{ $match: { institutionId: { $in: instIds } } }, { $group: { _id: '$institutionId', count: { $sum: 1 } } }]),
      User.aggregate([{ $match: { institutionId: { $in: instIds } } }, { $group: { _id: '$institutionId', count: { $sum: 1 } } }]),
      User.find({ institutionId: { $in: instIds }, role: 'INSTITUTION_ADMIN' }).select('_id name email phone isActive institutionId createdAt'),
      SubscriptionPlan.find().lean(),
    ]);

    const planById = new Map(allPlans.map((p) => [String(p._id), p]));
    const planByCode = new Map(allPlans.map((p) => [String(p.code || '').toUpperCase(), p]));
    const settingMap = new Map(settings.map((s) => [String(s.institutionId), s]));
    const studentMap = new Map(studentCounts.map((s) => [String(s._id), s.count]));
    const teacherMap = new Map(teacherCounts.map((t) => [String(t._id), t.count]));
    const userMap = new Map(userCounts.map((u) => [String(u._id), u.count]));
    const adminsMap = new Map();
    for (const adm of adminUsers) {
      const k = String(adm.institutionId);
      if (!adminsMap.has(k)) adminsMap.set(k, []);
      adminsMap.get(k).push(adm);
    }

    const enriched = institutions.map((inst) => {
      const idStr = String(inst._id);
      const setting = settingMap.get(idStr);
      const matchedPlan =
        (inst.planId ? planById.get(String(inst.planId)) : null) ||
        (inst.planCode ? planByCode.get(String(inst.planCode).toUpperCase()) : null) ||
        null;
      const entitlements = resolveInstitutionEntitlements(inst, matchedPlan);
      return {
        ...inst.toObject(),
        gradeRange: normalizeGradeRange(inst.gradeRange || setting?.gradeRange),
        branding: buildInstitutionBranding(inst, setting, matchedPlan),
        entitlements,
        studentCount: studentMap.get(idStr) || 0,
        teacherCount: teacherMap.get(idStr) || 0,
        userCount: userMap.get(idStr) || 0,
        admins: adminsMap.get(idStr) || [],
      };
    });

    res.status(200).json({
      success: true,
      count: enriched.length,
      institutions: enriched,
    });
  } catch (error) {
    next(error);
  }
};

exports.createInstitution = async (req, res, next) => {
  try {
    const {
      name,
      code,
      type,
      address,
      phone,
      email,
      website,
      affiliation,
      logo,
      academicYear,
      currencySymbol,
      principalName,
      gradeRange,
      planId,
      planCode,
      billingCycle,
      subscriptionStatus,
      amountPaid,
      paymentReference,
      isActive,
    } = req.body;

    if (!name || !code) {
      return res.status(400).json({
        success: false,
        message: 'Institution name and unique code are required.',
      });
    }

    const normalizedCode = String(code).trim().toUpperCase();
    const existingCode = await Institution.findOne({ code: normalizedCode });
    if (existingCode) {
      return res.status(400).json({
        success: false,
        message: `Institution code '${normalizedCode}' is already registered.`,
      });
    }

    let resolvedPlan = null;
    if (planId && mongoose.Types.ObjectId.isValid(String(planId))) {
      resolvedPlan = await SubscriptionPlan.findById(planId);
    } else if (planCode) {
      resolvedPlan = await SubscriptionPlan.findOne({ code: String(planCode).trim().toUpperCase() });
    }
    const normalizedCycle = ['MONTHLY', 'YEARLY', 'TRIAL', 'CUSTOM'].includes(String(billingCycle || '').toUpperCase())
      ? String(billingCycle).toUpperCase()
      : 'MONTHLY';
    const now = new Date();
    const endDate = new Date(now);
    endDate.setDate(endDate.getDate() + (normalizedCycle === 'YEARLY' ? 365 : 30));

    const normalizedGradeRange = normalizeGradeRange(gradeRange);
    const institution = await Institution.create({
      name: String(name).trim(),
      code: normalizedCode,
      type: ['SCHOOL', 'COLLEGE'].includes(String(type).toUpperCase()) ? String(type).toUpperCase() : 'SCHOOL',
      gradeRange: normalizedGradeRange,
      address: address ? String(address).trim() : '',
      phone: phone ? String(phone).trim() : '',
      email: email ? String(email).trim() : '',
      website: website ? String(website).trim() : '',
      affiliation: affiliation ? String(affiliation).trim() : '',
      logo: logo || '',
      isActive: isActive !== undefined ? Boolean(isActive) : true,
      planId: resolvedPlan?._id || null,
      planCode: resolvedPlan?.code || (planCode ? String(planCode).trim().toUpperCase() : ''),
      planName: resolvedPlan?.name || '',
      billingCycle: normalizedCycle,
      subscriptionStatus: subscriptionStatus || 'ACTIVE',
      amountPaid:
        amountPaid !== undefined
          ? Number(amountPaid) || 0
          : resolvedPlan
          ? normalizedCycle === 'YEARLY'
            ? resolvedPlan.yearlyPrice
            : resolvedPlan.monthlyPrice
          : 0,
      paymentReference: paymentReference ? String(paymentReference).trim() : '',
      lastPaymentDate: now,
      subscriptionStartDate: now,
      subscriptionEndDate: endDate,
    });

    const setting = await InstitutionSetting.create({
      institutionId: institution._id,
      institutionName: institution.name,
      institutionCode: institution.code,
      gradeRange: normalizedGradeRange,
      logo: institution.logo || '',
      affiliation: institution.affiliation || '',
      principalName: principalName ? String(principalName).trim() : '',
      contactEmail: institution.email || '',
      contactPhone: institution.phone || '',
      address: institution.address || '',
      website: institution.website || '',
      academicYear: academicYear || `${new Date().getFullYear()}-${new Date().getFullYear() + 1}`,
      currencySymbol: currencySymbol || '₹',
    });

    await logAudit({
      action: 'INSTITUTION_CREATED',
      actor: req.user,
      resource: `Institution: ${institution.name} (${institution.code})`,
      institutionId: institution._id,
      req,
    }).catch(() => {});

    res.status(201).json({
      success: true,
      message: `Institution '${institution.name}' onboarded successfully.`,
      institution: {
        ...institution.toObject(),
        branding: buildInstitutionBranding(institution, setting),
        studentCount: 0,
        teacherCount: 0,
        userCount: 0,
        admins: [],
      },
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({ success: false, message: 'Duplicate institution code or admin email.' });
    }
    next(error);
  }
};

exports.updateInstitution = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid institution ID.' });
    }

    const institution = await Institution.findById(id);
    if (!institution) {
      return res.status(404).json({ success: false, message: 'Institution not found.' });
    }

    // Platform governance fields only — school-owned personal branding (logo, address, email, phone) is edited strictly by the school's Institution Admin
    const updatable = [
      'isActive',
      'suspendedReason',
      'billingCycle',
      'subscriptionStatus',
      'amountPaid',
      'paymentReference',
    ];
    for (const key of updatable) {
      if (req.body[key] !== undefined) {
        institution[key] = req.body[key];
      }
    }
    if (req.body.planId && mongoose.Types.ObjectId.isValid(String(req.body.planId))) {
      const plan = await SubscriptionPlan.findById(req.body.planId);
      if (plan) {
        institution.planId = plan._id;
        institution.planCode = plan.code;
        institution.planName = plan.name;
      }
    }
    await institution.save();

    const setting = await InstitutionSetting.findOne({ institutionId: institution._id });

    res.status(200).json({
      success: true,
      message: 'Institution subscription & platform governance updated successfully.',
      institution: {
        ...institution.toObject(),
        branding: buildInstitutionBranding(institution, setting),
      },
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({ success: false, message: 'Institution code already exists.' });
    }
    next(error);
  }
};

exports.toggleInstitutionStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const institution = await Institution.findById(id);
    if (!institution) {
      return res.status(404).json({ success: false, message: 'Institution not found.' });
    }

    const nextState = typeof req.body.isActive === 'boolean' ? req.body.isActive : !institution.isActive;
    institution.isActive = nextState;
    if (!nextState && req.body.suspendedReason !== undefined) {
      institution.suspendedReason = String(req.body.suspendedReason || '');
    } else if (nextState) {
      institution.suspendedReason = '';
    }
    await institution.save();

    await logAudit({
      action: nextState ? 'INSTITUTION_ACTIVATED' : 'INSTITUTION_SUSPENDED',
      actor: req.user,
      resource: `Institution Access: ${institution.name} (${institution.code}) -> ${nextState ? 'ACTIVE' : 'SUSPENDED'}`,
      institutionId: institution._id,
      req,
    }).catch(() => {});

    res.status(200).json({
      success: true,
      message: `${institution.name} access is now ${nextState ? 'ACTIVE' : 'SUSPENDED'}.`,
      institution,
    });
  } catch (error) {
    next(error);
  }
};

exports.getInstitutionAdmins = async (req, res, next) => {
  try {
    const { id } = req.params;
    const admins = await User.find({ institutionId: id, role: 'INSTITUTION_ADMIN' }).select('-password').sort({ createdAt: -1 });
    res.status(200).json({ success: true, count: admins.length, admins });
  } catch (error) {
    next(error);
  }
};

exports.createInstitutionAdmin = async (_req, res) => {
  return res.status(403).json({
    success: false,
    message: 'Super Admin cannot assign or create institution admins. Each institution registers and manages its own administrators.',
  });
};

exports.toggleInstitutionAdminStatus = async (_req, res) => {
  return res.status(403).json({
    success: false,
    message: 'Super Admin cannot modify individual institution admin accounts directly. Use institution-level Suspend/Activate access control instead.',
  });
};

exports.recordSubscriptionPayment = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid institution ID.' });
    }

    const institution = await Institution.findById(id);
    if (!institution) {
      return res.status(404).json({ success: false, message: 'Institution not found.' });
    }

    const { planId, planCode, billingCycle, amountPaid, paymentReference, activateAccess = true } = req.body;
    let plan = null;
    if (planId && mongoose.Types.ObjectId.isValid(String(planId))) {
      plan = await SubscriptionPlan.findById(planId);
    } else if (planCode) {
      plan = await SubscriptionPlan.findOne({ code: String(planCode).trim().toUpperCase() });
    } else if (institution.planId) {
      plan = await SubscriptionPlan.findById(institution.planId);
    }

    const cycle = ['MONTHLY', 'YEARLY', 'TRIAL', 'CUSTOM'].includes(String(billingCycle || '').toUpperCase())
      ? String(billingCycle).toUpperCase()
      : institution.billingCycle || 'MONTHLY';

    const now = new Date();
    const end = new Date(now);
    end.setDate(end.getDate() + (cycle === 'YEARLY' ? 365 : 30));

    if (plan) {
      institution.planId = plan._id;
      institution.planCode = plan.code;
      institution.planName = plan.name;
    }
    institution.billingCycle = cycle;
    institution.amountPaid =
      amountPaid !== undefined
        ? Number(amountPaid) || 0
        : plan
        ? cycle === 'YEARLY'
          ? plan.yearlyPrice
          : plan.monthlyPrice
        : institution.amountPaid || 0;
    institution.paymentReference = paymentReference ? String(paymentReference).trim() : institution.paymentReference || `PAY-${Date.now().toString().slice(-6)}`;
    institution.lastPaymentDate = now;
    institution.subscriptionStartDate = now;
    institution.subscriptionEndDate = end;
    institution.subscriptionStatus = activateAccess ? 'ACTIVE' : 'PENDING_PAYMENT';
    if (activateAccess) {
      if (['ACTIVE', 'GRACE', 'LOCKED'].includes(institution.demoStatus)) institution.demoStatus = 'CONVERTED';
      institution.subscriptionRequestedPlanId = null;
      institution.subscriptionRequestedPlanCode = '';
      institution.subscriptionRequestedBillingCycle = null;
      institution.subscriptionRequestedAt = null;
      institution.subscriptionRequestNote = '';
      institution.isActive = true;
      institution.suspendedReason = '';
    }

    await institution.save();

    await logAudit({
      action: 'SUBSCRIPTION_PAYMENT_RECORDED',
      actor: req.user,
      resource: `${institution.name} (${institution.code}): ${cycle} ${institution.planName || ''} — ₹${institution.amountPaid}`,
      institutionId: institution._id,
      req,
    }).catch(() => {});

    res.status(200).json({
      success: true,
      message: `Subscription payment recorded & access ${institution.isActive ? 'activated' : 'updated'} for ${institution.name}.`,
      institution,
    });
  } catch (error) {
    next(error);
  }
};

exports.updateInstitutionEntitlements = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid institution ID.' });
    }

    const institution = await Institution.findById(id);
    if (!institution) {
      return res.status(404).json({ success: false, message: 'Institution not found.' });
    }

    const { extraStudentQuota, customStudentLimit, extraStaffQuota, customStaffLimit, unlockedFeatures } = req.body;

    if (extraStudentQuota !== undefined) {
      institution.extraStudentQuota = Math.max(0, Number(extraStudentQuota) || 0);
    }
    if (customStudentLimit !== undefined) {
      institution.customStudentLimit =
        customStudentLimit === null || customStudentLimit === ''
          ? null
          : Math.max(1, Number(customStudentLimit) || 1);
    }
    if (extraStaffQuota !== undefined) {
      institution.extraStaffQuota = Math.max(0, Number(extraStaffQuota) || 0);
    }
    if (customStaffLimit !== undefined) {
      institution.customStaffLimit =
        customStaffLimit === null || customStaffLimit === ''
          ? null
          : Math.max(1, Number(customStaffLimit) || 1);
    }
    if (Array.isArray(unlockedFeatures)) {
      institution.unlockedFeatures = Array.from(
        new Set(
          unlockedFeatures
            .map((f) => String(f || '').trim().toUpperCase())
            .filter((f) => ALL_FEATURE_KEYS.includes(f))
        )
      );
    }

    await institution.save();
    const plan = await loadPlanForInstitution(institution);
    const entitlements = resolveInstitutionEntitlements(institution, plan);

    await logAudit({
      action: 'INSTITUTION_ENTITLEMENTS_UPDATED',
      actor: req.user,
      resource: `${institution.name} (${institution.code}): Student Limit ${entitlements.studentLimit}, Unlocked Features [${entitlements.unlockedFeatures.join(', ')}]`,
      institutionId: institution._id,
      req,
    }).catch(() => {});

    realtimeEmitter.emit('entitlements_updated', {
      event: 'entitlements_updated',
      institutionId: String(institution._id),
      entitlements,
      timestamp: Date.now(),
    });

    res.status(200).json({
      success: true,
      message: `Updated student limit (${entitlements.studentLimit}) & module access for ${institution.name}.`,
      institution,
      entitlements,
    });
  } catch (error) {
    next(error);
  }
};

const CAMPUS_IMAGE_DATA_URL_RE = /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/i;
const CAMPUS_IMAGE_HTTPS_RE = /^https:\/\/[^\s]+$/i;
const MAX_CAMPUS_IMAGE_CHARS = 3500000;

exports.getPublicCampusImage = async (req, res, next) => {
  try {
    let targetInst = null;
    let isAuthenticatedTenant = false;
    let isSuperAdmin = false;

    // 1. Prefer authenticated session's own tenant strictly (School A never sees School B)
    const authHeader = String(req.headers.authorization || '');
    if (authHeader.startsWith('Bearer ')) {
      try {
        const token = authHeader.split(' ')[1];
        const decoded = jwt.verify(token, getAccessSecret());
        const user = await User.findById(decoded.id).select('institutionId isActive role');
        const hasValidSession =
          user &&
          user.isActive !== false &&
          decoded.sid &&
          (await RefreshSession.exists({
            sessionId: decoded.sid,
            userId: user._id,
            revokedAt: null,
            expiresAt: { $gt: new Date() },
          }));
        if (hasValidSession) {
          isSuperAdmin = String(user.role || '').toUpperCase() === 'SUPER_ADMIN';
          if (user.institutionId && !isSuperAdmin) {
            isAuthenticatedTenant = true;
            targetInst = await Institution.findById(user.institutionId);
          }
        }
      } catch {
        // Invalid/expired public token cleanly falls back
      }
    }

    // 2. Or explicit ?school=CODE parameter on a school-specific landing link (only when not locked to another tenant)
    if (!targetInst && !isAuthenticatedTenant && req.query.school) {
      const code = String(req.query.school || '').trim().toUpperCase();
      if (code) {
        const candidate = await Institution.findOne({ code, isActive: { $ne: false } });
        if (candidate) {
          const refreshed = await refreshDemoState(candidate);
          if (!['PENDING_REVIEW', 'REJECTED', 'LOCKED'].includes(demoStateAt(refreshed))) {
            targetInst = refreshed;
          }
        }
      }
    }

    if (targetInst) {
      const setting = await InstitutionSetting.findOne({ institutionId: targetInst._id });
      const campusImage = setting?.campusImage || targetInst.campusImage || '';
      const campusImageMeta = setting?.campusImageMeta || targetInst.campusImageMeta || null;

      return res.status(200).json({
        success: true,
        campusImage,
        campusImageMeta: campusImage ? campusImageMeta : null,
        isDefault: !campusImage,
        institutionCode: targetInst.code || '',
        institutionName: setting?.institutionName || targetInst.name || '',
      });
    }

    // 3. Main platform Overview page (unauthenticated / without ?school=CODE, or Super Admin):
    // return the Super Admin's selected overview school photograph if configured.
    if (!isAuthenticatedTenant && !req.query.school) {
      const platform = await PlatformSetting.findOne().select('overviewCampusImages').lean();
      const activeOverview = (platform?.overviewCampusImages || []).find((item) => item.isActiveOnOverview && item.imageUrl);
      if (activeOverview) {
        return res.status(200).json({
          success: true,
          campusImage: activeOverview.imageUrl,
          campusImageMeta: activeOverview.meta || null,
          isDefault: false,
          institutionCode: activeOverview.schoolCode || '',
          institutionName: activeOverview.schoolName || '',
        });
      }
    }

    return res.status(200).json({
      success: true,
      campusImage: '',
      campusImageMeta: null,
      isDefault: true,
      institutionCode: '',
      institutionName: '',
    });
  } catch (err) {
    next(err);
  }
};

exports.updateCampusImage = async (req, res, next) => {
  try {
    const requestedId = req.body?.institutionId || req.query?.institutionId || getTenantId(req);
    const tenantId = requestedId && mongoose.Types.ObjectId.isValid(String(requestedId)) ? String(requestedId) : null;
    if (!tenantId) {
      return res.status(400).json({ success: false, message: 'Target institutionId is required.' });
    }

    const { campusImage, meta } = req.body || {};
    const raw = String(campusImage || '').trim();
    if (!raw) {
      return res.status(400).json({ success: false, message: 'Campus image payload is required.' });
    }
    if (raw.length > MAX_CAMPUS_IMAGE_CHARS) {
      return res.status(400).json({
        success: false,
        message: 'Campus image is too large. Please select an image under 2.5 MB.',
      });
    }
    if (!CAMPUS_IMAGE_DATA_URL_RE.test(raw) && !CAMPUS_IMAGE_HTTPS_RE.test(raw)) {
      return res.status(400).json({
        success: false,
        message: 'Unsupported image format. Only PNG, JPG, JPEG, and WEBP images are allowed.',
      });
    }

    const sanitizedMeta = {
      fileName: String(meta?.fileName || 'campus-photo').slice(0, 180),
      mimeType: String(meta?.mimeType || 'image/jpeg').slice(0, 64),
      sizeBytes: Number(meta?.sizeBytes) || raw.length,
      width: Number(meta?.width) || 0,
      height: Number(meta?.height) || 0,
      uploadedAt: new Date(),
      uploadedBy: req.user?.name || req.user?.email || 'Institution Admin',
    };

    const inst = await Institution.findById(tenantId);
    if (!inst) {
      return res.status(404).json({ success: false, message: 'Institution not found.' });
    }
    await ensureInstitutionSettings(inst);

    const [updatedInst, updatedSetting] = await Promise.all([
      Institution.findByIdAndUpdate(
        tenantId,
        { $set: { campusImage: raw, campusImageMeta: sanitizedMeta } },
        { new: true }
      ),
      InstitutionSetting.findOneAndUpdate(
        { institutionId: tenantId },
        { $set: { campusImage: raw, campusImageMeta: sanitizedMeta } },
        { new: true, upsert: true }
      ),
    ]);

    const plan = await loadPlanForInstitution(updatedInst);
    const branding = buildInstitutionBranding(updatedInst, updatedSetting, plan);

    await logAudit({
      actor: req.user?.name || 'Institution Admin',
      actorEmail: req.user?.email,
      actorRole: req.user?.role || 'INSTITUTION_ADMIN',
      action: 'UPDATE_CAMPUS_IMAGE',
      resource: `${updatedInst.name} (${updatedInst.code}) • ${sanitizedMeta.fileName}`,
      institutionId: tenantId,
      req,
    }).catch(() => {});

    emitRealtimeEvent({
      event: 'branding_updated',
      institutionId: tenantId,
      roles: ['INSTITUTION_ADMIN', 'PRINCIPAL', 'TEACHER', 'STUDENT', 'PARENT'],
      data: { action: 'CAMPUS_IMAGE_UPDATED', institutionCode: updatedInst.code },
    });

    res.status(200).json({
      success: true,
      message: 'Landing Page Campus Image updated successfully!',
      campusImage: raw,
      campusImageMeta: sanitizedMeta,
      branding,
    });
  } catch (err) {
    next(err);
  }
};

exports.removeCampusImage = async (req, res, next) => {
  try {
    const requestedId = req.body?.institutionId || req.query?.institutionId || getTenantId(req);
    const tenantId = requestedId && mongoose.Types.ObjectId.isValid(String(requestedId)) ? String(requestedId) : null;
    if (!tenantId) {
      return res.status(400).json({ success: false, message: 'Target institutionId is required.' });
    }

    const emptyMeta = {
      fileName: '',
      mimeType: '',
      sizeBytes: 0,
      width: 0,
      height: 0,
      uploadedAt: null,
      uploadedBy: '',
    };

    const [updatedInst, updatedSetting] = await Promise.all([
      Institution.findByIdAndUpdate(
        tenantId,
        { $set: { campusImage: '', campusImageMeta: emptyMeta } },
        { new: true }
      ),
      InstitutionSetting.findOneAndUpdate(
        { institutionId: tenantId },
        { $set: { campusImage: '', campusImageMeta: emptyMeta } },
        { new: true }
      ),
    ]);

    if (!updatedInst) {
      return res.status(404).json({ success: false, message: 'Institution not found.' });
    }

    const plan = await loadPlanForInstitution(updatedInst);
    const branding = buildInstitutionBranding(updatedInst, updatedSetting, plan);

    await logAudit({
      actor: req.user?.name || 'Institution Admin',
      actorEmail: req.user?.email,
      actorRole: req.user?.role || 'INSTITUTION_ADMIN',
      action: 'REMOVE_CAMPUS_IMAGE',
      resource: `${updatedInst.name} (${updatedInst.code})`,
      institutionId: tenantId,
      req,
    }).catch(() => {});

    emitRealtimeEvent({
      event: 'branding_updated',
      institutionId: tenantId,
      roles: ['INSTITUTION_ADMIN', 'PRINCIPAL', 'TEACHER', 'STUDENT', 'PARENT'],
      data: { action: 'CAMPUS_IMAGE_REMOVED', institutionCode: updatedInst.code },
    });

    res.status(200).json({
      success: true,
      message: 'Custom campus image removed. Default campus image restored.',
      campusImage: '',
      campusImageMeta: null,
      branding,
    });
  } catch (err) {
    next(err);
  }
};
