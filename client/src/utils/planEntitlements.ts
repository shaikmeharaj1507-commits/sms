export type FeatureKey =
  | 'CORE_ACADEMICS'
  | 'FINANCE_BASIC'
  | 'FINANCE_ADVANCED'
  | 'LIBRARY'
  | 'HOSTEL'
  | 'TRANSPORT'
  | 'EXAM_SUITE'
  | 'FRONT_DESK'
  | 'CAMPUS_CLINIC'
  | 'GATE_SECURITY'
  | 'PTM_SUITE'
  | 'SMART_ID_CARDS'
  | 'SUBSTITUTION_DESK'
  | 'ASSESSMENT_PLUS'
  | 'CONDUCT_MERIT'
  | 'DOCUMENTS_VAULT'
  | 'REPORTS_ANALYTICS'
  | 'AUDIT_LOGS';

export const FEATURE_CATALOG: Array<{ key: FeatureKey; label: string; description: string }> = [
  { key: 'FINANCE_ADVANCED', label: 'Advanced Finance & Audit', description: 'Scholarships, Expenses & Financial MIS Audit' },
  { key: 'LIBRARY', label: 'Library Management', description: 'Book Catalog, Issue/Return Circulation & Fines' },
  { key: 'HOSTEL', label: 'Hostel & Mess Suite', description: 'Buildings, Room Allocations, Mess & Outpass' },
  { key: 'TRANSPORT', label: 'Transport & Fleet Ops', description: 'Live Bus Trips, Boarding, Routes & Maintenance' },
  { key: 'EXAM_SUITE', label: 'Examination Controller Suite', description: 'Exam Hall Seating, Invigilators & Result Publishing' },
  { key: 'FRONT_DESK', label: 'Front Desk & Reception', description: 'Campus Visitors & Walk-in Admission Inquiries' },
  { key: 'CAMPUS_CLINIC', label: 'Campus Nurse & Infirmary', description: 'Medical Profiles, Clinic Visits & Parent Pickup Alerts' },
  { key: 'GATE_SECURITY', label: 'Campus Gate Security', description: 'Live Outpass & Leave Gate Pass Verification' },
  { key: 'PTM_SUITE', label: 'PTM Scheduler & Queue', description: 'Atomic Parent-Teacher Meeting Slots & Meeting Notes' },
  { key: 'SMART_ID_CARDS', label: 'Digital Smart ID Cards', description: 'HMAC-Signed QR Campus Passes & Instant Desk Verification' },
  { key: 'SUBSTITUTION_DESK', label: 'Substitution & Proxy Desk', description: 'Automated Leave-to-Timetable Proxy Cover Allocation' },
  { key: 'ASSESSMENT_PLUS', label: 'Online Quizzes & Report Cards', description: 'Timed Auto-Graded MCQ Quizzes & Official Branded PDF Report Cards' },
  { key: 'CONDUCT_MERIT', label: 'Merit & Conduct Ledger', description: 'House Points Leaderboard, Achievements & Parent Acknowledgements' },
  { key: 'DOCUMENTS_VAULT', label: 'Documents & Vault', description: 'Verified Digital Certificates & Archive' },
  { key: 'REPORTS_ANALYTICS', label: 'Executive Reports & MIS', description: 'Cross-module Institutional Analytics & Exports' },
  { key: 'AUDIT_LOGS', label: 'Security Audit Logs', description: 'Tamper-evident Activity & Access Logs' },
];

export const PATH_FEATURE_MAP: Array<[string, FeatureKey]> = [
  ['/library', 'LIBRARY'],
  ['/admin/library', 'LIBRARY'],
  ['/hostel', 'HOSTEL'],
  ['/admin/hostel', 'HOSTEL'],
  ['/transport', 'TRANSPORT'],
  ['/dashboard/transport', 'TRANSPORT'],
  ['/admin/transport', 'TRANSPORT'],
  ['/dashboard/exam-controller', 'EXAM_SUITE'],
  ['/exam-controller/classes', 'EXAM_SUITE'],
  ['/dashboard/reception', 'FRONT_DESK'],
  ['/dashboard/nurse', 'CAMPUS_CLINIC'],
  ['/dashboard/security', 'GATE_SECURITY'],
  ['/ptm', 'PTM_SUITE'],
  ['/smart-id', 'SMART_ID_CARDS'],
  ['/substitutions', 'SUBSTITUTION_DESK'],
  ['/assessments', 'ASSESSMENT_PLUS'],
  ['/conduct', 'CONDUCT_MERIT'],
  ['/documents', 'DOCUMENTS_VAULT'],
  ['/admin/documents', 'DOCUMENTS_VAULT'],
  ['/finance/expenses', 'FINANCE_ADVANCED'],
  ['/finance/scholarships', 'FINANCE_ADVANCED'],
  ['/finance/transactions', 'FINANCE_ADVANCED'],
  ['/finance/reports', 'FINANCE_ADVANCED'],
  ['/reports', 'REPORTS_ANALYTICS'],
  ['/admin/reports', 'REPORTS_ANALYTICS'],
  ['/audit-logs', 'AUDIT_LOGS'],
];

export const getFeatureForPath = (path: string): FeatureKey | null => {
  const cleanPath = String(path || '').split('?')[0].split('#')[0];
  const match = PATH_FEATURE_MAP.find(([prefix]) => cleanPath === prefix || cleanPath.startsWith(prefix + '/'));
  return match ? match[1] : null;
};

export const isFeatureEnabledForInstitution = (
  enabledFeatures: string[] | undefined,
  feature: FeatureKey | null
): boolean => {
  if (!feature) return true;
  if (!Array.isArray(enabledFeatures) || enabledFeatures.length === 0) return true;
  return enabledFeatures.includes(feature);
};
