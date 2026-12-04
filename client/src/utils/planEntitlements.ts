export type FeatureKey =
  | 'CORE_ACADEMICS'
  | 'FINANCE_BASIC'
  | 'FINANCE_ADVANCED'
  | 'LIBRARY'
  | 'HOSTEL'
  | 'TRANSPORT'
  | 'DOCUMENTS_VAULT'
  | 'REPORTS_ANALYTICS'
  | 'AUDIT_LOGS';

export const FEATURE_CATALOG: Array<{ key: FeatureKey; label: string; description: string }> = [
  { key: 'FINANCE_ADVANCED', label: 'Advanced Finance & Audit', description: 'Scholarships, Expenses & Financial MIS Audit' },
  { key: 'LIBRARY', label: 'Library Management', description: 'Book Catalog, Issue/Return Circulation & Fines' },
  { key: 'HOSTEL', label: 'Hostel & Mess Suite', description: 'Buildings, Room Allocations, Mess & Outpass' },
  { key: 'TRANSPORT', label: 'Transport Routes', description: 'Fleet Tracking, Bus Routes & Stop Allocations' },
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
  ['/admin/transport', 'TRANSPORT'],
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
  const match = PATH_FEATURE_MAP.find(([prefix]) => path === prefix || path.startsWith(prefix + '/'));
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
