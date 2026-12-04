const FEATURE_KEYS = {
  CORE_ACADEMICS: 'CORE_ACADEMICS',
  FINANCE_BASIC: 'FINANCE_BASIC',
  FINANCE_ADVANCED: 'FINANCE_ADVANCED',
  LIBRARY: 'LIBRARY',
  HOSTEL: 'HOSTEL',
  TRANSPORT: 'TRANSPORT',
  DOCUMENTS_VAULT: 'DOCUMENTS_VAULT',
  REPORTS_ANALYTICS: 'REPORTS_ANALYTICS',
  AUDIT_LOGS: 'AUDIT_LOGS',
};

const FEATURE_LABELS = {
  CORE_ACADEMICS: 'Core Academics, Attendance, Timetable & Exams',
  FINANCE_BASIC: 'Fee Invoicing & Custom School Receipts',
  FINANCE_ADVANCED: 'Scholarships, Expenses & Full Financial Audit',
  LIBRARY: 'Library Catalog, Issue/Return & Fines',
  HOSTEL: 'Hostel Buildings, Rooms, Mess & Outpass',
  TRANSPORT: 'Transport Fleet & Route Tracking',
  DOCUMENTS_VAULT: 'Verified Document Vault & Certificates',
  REPORTS_ANALYTICS: 'Executive MIS Reports & Analytics',
  AUDIT_LOGS: 'Institution Security Audit Logs',
};

const ALL_FEATURE_KEYS = Object.values(FEATURE_KEYS);

const DEFAULT_PLAN_FEATURES = {
  STARTER: [FEATURE_KEYS.CORE_ACADEMICS, FEATURE_KEYS.FINANCE_BASIC],
  GROWTH: [
    FEATURE_KEYS.CORE_ACADEMICS,
    FEATURE_KEYS.FINANCE_BASIC,
    FEATURE_KEYS.FINANCE_ADVANCED,
    FEATURE_KEYS.LIBRARY,
    FEATURE_KEYS.HOSTEL,
    FEATURE_KEYS.TRANSPORT,
    FEATURE_KEYS.DOCUMENTS_VAULT,
  ],
  ENTERPRISE: [...ALL_FEATURE_KEYS],
};

const getDefaultFeaturesForPlanCode = (planCode = 'STARTER') => {
  const normalized = String(planCode || 'STARTER').trim().toUpperCase();
  if (DEFAULT_PLAN_FEATURES[normalized]) {
    return [...DEFAULT_PLAN_FEATURES[normalized]];
  }
  if (normalized.includes('ENT')) return [...DEFAULT_PLAN_FEATURES.ENTERPRISE];
  if (normalized.includes('GROW') || normalized.includes('PRO')) return [...DEFAULT_PLAN_FEATURES.GROWTH];
  return [...DEFAULT_PLAN_FEATURES.STARTER];
};

const resolveInstitutionEntitlements = (institution, plan) => {
  const planCode = String(plan?.code || institution?.planCode || 'STARTER').trim().toUpperCase();
  const planName = plan?.name || institution?.planName || (planCode === 'GROWTH' ? 'Growth Campus' : planCode === 'ENTERPRISE' ? 'Enterprise Multi-Campus' : 'Starter School');

  const baseStudentLimit = Number(plan?.includedStudents) || (planCode === 'ENTERPRISE' ? 5000 : planCode === 'GROWTH' ? 1200 : 300);
  const extraStudentQuota = Number(institution?.extraStudentQuota || 0);
  const customStudentLimit =
    institution?.customStudentLimit !== null && institution?.customStudentLimit !== undefined
      ? Number(institution.customStudentLimit)
      : null;
  const studentLimit = customStudentLimit !== null ? Math.max(1, customStudentLimit) : baseStudentLimit + Math.max(0, extraStudentQuota);

  const baseStaffLimit = Number(plan?.includedStaff) || (planCode === 'ENTERPRISE' ? 450 : planCode === 'GROWTH' ? 120 : 35);
  const extraStaffQuota = Number(institution?.extraStaffQuota || 0);
  const customStaffLimit =
    institution?.customStaffLimit !== null && institution?.customStaffLimit !== undefined
      ? Number(institution.customStaffLimit)
      : null;
  const staffLimit = customStaffLimit !== null ? Math.max(1, customStaffLimit) : baseStaffLimit + Math.max(0, extraStaffQuota);

  const planFeatures =
    Array.isArray(plan?.allowedFeatures) && plan.allowedFeatures.length > 0
      ? plan.allowedFeatures
      : getDefaultFeaturesForPlanCode(planCode);
  const unlockedFeatures = Array.isArray(institution?.unlockedFeatures) ? institution.unlockedFeatures : [];

  const enabledFeatures = Array.from(
    new Set([
      FEATURE_KEYS.CORE_ACADEMICS,
      FEATURE_KEYS.FINANCE_BASIC,
      ...planFeatures,
      ...unlockedFeatures,
    ])
  );

  return {
    planCode,
    planName,
    baseStudentLimit,
    extraStudentQuota,
    customStudentLimit,
    studentLimit,
    baseStaffLimit,
    extraStaffQuota,
    customStaffLimit,
    staffLimit,
    planFeatures,
    unlockedFeatures,
    enabledFeatures,
  };
};

module.exports = {
  FEATURE_KEYS,
  FEATURE_LABELS,
  ALL_FEATURE_KEYS,
  DEFAULT_PLAN_FEATURES,
  getDefaultFeaturesForPlanCode,
  resolveInstitutionEntitlements,
};
