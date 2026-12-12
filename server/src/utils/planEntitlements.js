const FEATURE_KEYS = {
  CORE_ACADEMICS: 'CORE_ACADEMICS',
  FINANCE_BASIC: 'FINANCE_BASIC',
  FINANCE_ADVANCED: 'FINANCE_ADVANCED',
  LIBRARY: 'LIBRARY',
  HOSTEL: 'HOSTEL',
  TRANSPORT: 'TRANSPORT',
  EXAM_SUITE: 'EXAM_SUITE',
  FRONT_DESK: 'FRONT_DESK',
  CAMPUS_CLINIC: 'CAMPUS_CLINIC',
  GATE_SECURITY: 'GATE_SECURITY',
  PTM_SUITE: 'PTM_SUITE',
  SMART_ID_CARDS: 'SMART_ID_CARDS',
  SUBSTITUTION_DESK: 'SUBSTITUTION_DESK',
  ASSESSMENT_PLUS: 'ASSESSMENT_PLUS',
  CONDUCT_MERIT: 'CONDUCT_MERIT',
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
  TRANSPORT: 'Transport Fleet, Live Trips & Boarding Tracking',
  EXAM_SUITE: 'Examination Controller, Seating & Result Publishing',
  FRONT_DESK: 'Front Desk Reception, Visitors & Admission Inquiries',
  CAMPUS_CLINIC: 'Campus Nurse Infirmary & Parent Health Alerts',
  GATE_SECURITY: 'Campus Gate Security & Outpass Verification',
  PTM_SUITE: 'Parent-Teacher Meeting (PTM) Slot Scheduler & Live Queue',
  SMART_ID_CARDS: 'Cryptographic Digital Smart ID Cards & One-Scan Verification',
  SUBSTITUTION_DESK: 'Automated Teacher Substitution & Proxy Cover Desk',
  ASSESSMENT_PLUS: 'Timed Online Quizzes & Official Branded Report Card PDFs',
  CONDUCT_MERIT: 'Student Merit Points, House Leaderboard & Conduct Ledger',
  DOCUMENTS_VAULT: 'Verified Document Vault & Certificates',
  REPORTS_ANALYTICS: 'Executive MIS Reports & Analytics',
  AUDIT_LOGS: 'Institution Security Audit Logs',
};

const ALL_FEATURE_KEYS = Object.values(FEATURE_KEYS);

const NEW_ROLE_FEATURES = [
  FEATURE_KEYS.EXAM_SUITE,
  FEATURE_KEYS.FRONT_DESK,
  FEATURE_KEYS.CAMPUS_CLINIC,
  FEATURE_KEYS.GATE_SECURITY,
];

const NEW_EXPANSION_FEATURES = [
  FEATURE_KEYS.PTM_SUITE,
  FEATURE_KEYS.SMART_ID_CARDS,
  FEATURE_KEYS.SUBSTITUTION_DESK,
  FEATURE_KEYS.ASSESSMENT_PLUS,
  FEATURE_KEYS.CONDUCT_MERIT,
];

const DEFAULT_PLAN_FEATURES = {
  STARTER: [
    FEATURE_KEYS.CORE_ACADEMICS,
    FEATURE_KEYS.FINANCE_BASIC,
    FEATURE_KEYS.SUBSTITUTION_DESK,
    FEATURE_KEYS.CONDUCT_MERIT,
  ],
  GROWTH: [
    FEATURE_KEYS.CORE_ACADEMICS,
    FEATURE_KEYS.FINANCE_BASIC,
    FEATURE_KEYS.FINANCE_ADVANCED,
    FEATURE_KEYS.LIBRARY,
    FEATURE_KEYS.HOSTEL,
    FEATURE_KEYS.TRANSPORT,
    FEATURE_KEYS.EXAM_SUITE,
    FEATURE_KEYS.FRONT_DESK,
    FEATURE_KEYS.CAMPUS_CLINIC,
    FEATURE_KEYS.PTM_SUITE,
    FEATURE_KEYS.SMART_ID_CARDS,
    FEATURE_KEYS.SUBSTITUTION_DESK,
    FEATURE_KEYS.ASSESSMENT_PLUS,
    FEATURE_KEYS.CONDUCT_MERIT,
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
  const planName =
    plan?.name ||
    institution?.planName ||
    (planCode === 'GROWTH'
      ? 'Growth Campus'
      : planCode === 'ENTERPRISE'
        ? 'Enterprise Multi-Campus'
        : 'Starter School');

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

  let planFeatures =
    Array.isArray(plan?.allowedFeatures) && plan.allowedFeatures.length > 0
      ? [...plan.allowedFeatures]
      : getDefaultFeaturesForPlanCode(planCode);

  // Backfill newly introduced role-suite keys only for pre-existing Growth/Enterprise plan documents
  // that have not yet configured any of the new role flags.
  const hasAnyNewRoleFlag = planFeatures.some((key) => NEW_ROLE_FEATURES.includes(key));
  if (!hasAnyNewRoleFlag && planCode !== 'STARTER') {
    const defaultsForTier = getDefaultFeaturesForPlanCode(planCode);
    planFeatures = Array.from(new Set([...planFeatures, ...defaultsForTier]));
  }

  // Backfill newly added campus suite features once for pre-existing plans that have not configured them yet.
  const hasAnyExpansionFlag = planFeatures.some((key) => NEW_EXPANSION_FEATURES.includes(key));
  if (!hasAnyExpansionFlag) {
    const defaultsForTier = getDefaultFeaturesForPlanCode(planCode).filter((key) =>
      NEW_EXPANSION_FEATURES.includes(key)
    );
    planFeatures = Array.from(new Set([...planFeatures, ...defaultsForTier]));
  }

  const unlockedFeatures = Array.isArray(institution?.unlockedFeatures) ? institution.unlockedFeatures : [];
  const hasDemoAccess = ['ACTIVE', 'GRACE'].includes(String(institution?.demoStatus || '').toUpperCase()) ||
    (String(institution?.demoStatus || '').toUpperCase() === 'LOCKED' && institution?.isActive === true && institution?.demoManualUnlockUntil && new Date(institution.demoManualUnlockUntil) > new Date());
  if (hasDemoAccess) planFeatures = [...ALL_FEATURE_KEYS];

  const enabledFeatures = Array.from(
    new Set([
      FEATURE_KEYS.CORE_ACADEMICS,
      FEATURE_KEYS.FINANCE_BASIC,
      ...planFeatures,
      ...unlockedFeatures,
      ...(hasDemoAccess ? ALL_FEATURE_KEYS : []),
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
    isDemo: hasDemoAccess,
    demoStatus: hasDemoAccess ? institution.demoStatus : null,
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
