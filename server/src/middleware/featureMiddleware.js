const Institution = require('../models/Institution');
const SubscriptionPlan = require('../models/SubscriptionPlan');
const Student = require('../models/Student');
const Teacher = require('../models/Teacher');
const { resolveInstitutionEntitlements, FEATURE_LABELS } = require('../utils/planEntitlements');

const loadPlanForInstitution = async (institution) => {
  if (!institution) return null;
  if (institution.planId) {
    const byId = await SubscriptionPlan.findById(institution.planId).lean().catch(() => null);
    if (byId) return byId;
  }
  if (institution.planCode) {
    return await SubscriptionPlan.findOne({ code: String(institution.planCode).trim().toUpperCase() }).lean().catch(() => null);
  }
  return null;
};

const resolveEntitlementsForInstitution = async (institutionOrId) => {
  const institution =
    institutionOrId && typeof institutionOrId === 'object' && institutionOrId._id
      ? institutionOrId
      : institutionOrId
      ? await Institution.findById(institutionOrId).lean().catch(() => null)
      : null;

  if (!institution) return resolveInstitutionEntitlements(null, null);
  const plan = await loadPlanForInstitution(institution);
  return resolveInstitutionEntitlements(institution, plan);
};

const checkStudentQuota = async (institutionOrId) => {
  const institutionId =
    institutionOrId && typeof institutionOrId === 'object' && institutionOrId._id
      ? institutionOrId._id
      : institutionOrId;
  if (!institutionId) {
    return { allowed: true, currentStudents: 0, studentLimit: 999999, remainingStudents: 999999 };
  }

  const [entitlements, currentStudents] = await Promise.all([
    resolveEntitlementsForInstitution(institutionOrId),
    Student.countDocuments({ institutionId }),
  ]);

  const studentLimit = Number(entitlements.studentLimit) || 300;
  const remainingStudents = Math.max(0, studentLimit - currentStudents);

  return {
    allowed: currentStudents < studentLimit,
    currentStudents,
    studentLimit,
    baseStudentLimit: entitlements.baseStudentLimit,
    extraStudentQuota: entitlements.extraStudentQuota,
    remainingStudents,
    planName: entitlements.planName,
    planCode: entitlements.planCode,
  };
};

const checkStaffQuota = async (institutionOrId) => {
  const institutionId =
    institutionOrId && typeof institutionOrId === 'object' && institutionOrId._id
      ? institutionOrId._id
      : institutionOrId;
  if (!institutionId) {
    return { allowed: true, currentStaff: 0, staffLimit: 999999 };
  }

  const [entitlements, currentStaff] = await Promise.all([
    resolveEntitlementsForInstitution(institutionOrId),
    Teacher.countDocuments({ institutionId }),
  ]);

  const staffLimit = Number(entitlements.staffLimit) || 35;
  return {
    allowed: currentStaff < staffLimit,
    currentStaff,
    staffLimit,
    planName: entitlements.planName,
  };
};

const requireFeature = (featureKey) => {
  return async (req, res, next) => {
    try {
      if (String(req.user?.role || '').toUpperCase() === 'SUPER_ADMIN') {
        return next();
      }
      const inst = req.institution || (req.tenantId ? await Institution.findById(req.tenantId).lean() : null);
      if (!inst) return next();

      const entitlements = await resolveEntitlementsForInstitution(inst);
      if (entitlements.enabledFeatures.includes(featureKey)) {
        return next();
      }

      const featureLabel = FEATURE_LABELS[featureKey] || featureKey;
      return res.status(403).json({
        success: false,
        code: 'FEATURE_LOCKED',
        requiredFeature: featureKey,
        planCode: entitlements.planCode,
        planName: entitlements.planName,
        message: `${featureLabel} is not included in your current '${entitlements.planName}' package. Send an unlock request to Platform Super Admin.`,
      });
    } catch (err) {
      return next(err);
    }
  };
};

module.exports = {
  loadPlanForInstitution,
  resolveEntitlementsForInstitution,
  checkStudentQuota,
  checkStaffQuota,
  requireFeature,
};
