const mongoose = require('mongoose');
const { resolveInstitutionEntitlements } = require('./planEntitlements');
const { normalizeGradeRange } = require('./gradeScope');

const buildInstitutionBranding = (institution, setting, plan = null) => {
  const currentYear = new Date().getFullYear();
  const entitlements = institution ? resolveInstitutionEntitlements(institution, plan) : null;
  const gradeRange = normalizeGradeRange(institution?.gradeRange || setting?.gradeRange || '1-10');

  return {
    _id: institution?._id || setting?.institutionId || null,
    institutionId: institution?._id || setting?.institutionId || null,
    name: setting?.institutionName || institution?.name || 'Campus Institution',
    code: setting?.institutionCode || institution?.code || '',
    type: institution?.type || 'SCHOOL',
    gradeRange,
    logo: setting?.logo || institution?.logo || '',
    campusImage: setting?.campusImage || institution?.campusImage || '',
    campusImageMeta: setting?.campusImageMeta || institution?.campusImageMeta || null,
    affiliation: setting?.affiliation || institution?.affiliation || '',
    principalName: setting?.principalName || institution?.principalName || '',
    principalEmail: setting?.principalEmail || institution?.principalEmail || '',
    principalPhone: setting?.principalPhone || institution?.principalPhone || '',
    address: setting?.address || institution?.address || '',
    city: setting?.city || '',
    state: setting?.state || '',
    pincode: setting?.pincode || '',
    establishedYear: setting?.establishedYear || institution?.establishedYear || '',
    about: setting?.about || institution?.about || '',
    phone: setting?.contactPhone || institution?.phone || '',
    email: setting?.contactEmail || institution?.email || '',
    website: setting?.website || institution?.website || '',
    academicYear: setting?.academicYear || `${currentYear}-${currentYear + 1}`,
    currencySymbol: setting?.currencySymbol || '₹',
    receiptFooterNote:
      setting?.receiptFooterNote ||
      'This is a computer-generated institutional receipt valid for all statutory & academic audits.',
    signatureLabel: setting?.signatureLabel || 'Authorized Signatory / Accounts Office',
    isActive: institution ? institution.isActive !== false : true,
    entitlements,
  };
};

const getTenantId = (req) => {
  if (req?.tenantId) return req.tenantId;
  if (req?.user && req.user.role !== 'SUPER_ADMIN' && req.user.institutionId) {
    return req.user.institutionId;
  }
  return null;
};

const requireTenantId = (req, res) => {
  const tenantId = getTenantId(req);
  if (tenantId) return tenantId;

  if (req?.user?.role === 'SUPER_ADMIN') {
    res.status(400).json({
      success: false,
      message: 'Please select a target institution (?institutionId=...) for this operation.',
    });
    return null;
  }

  res.status(403).json({
    success: false,
    message: 'Account is not assigned to an active institution.',
  });
  return null;
};

const applyTenantFilter = (req, baseQuery = {}) => {
  const tenantId = getTenantId(req);
  if (tenantId) {
    return { ...baseQuery, institutionId: tenantId };
  }
  if (req?.user?.role === 'SUPER_ADMIN') {
    return { ...baseQuery };
  }
  return { ...baseQuery, institutionId: null, _id: null };
};

const withTenantData = (req, payload = {}) => {
  const cleaned = { ...payload };
  if (req?.user?.role !== 'SUPER_ADMIN') {
    delete cleaned.institutionId;
  }
  const tenantId = getTenantId(req) || cleaned.institutionId;
  if (tenantId) {
    cleaned.institutionId = tenantId;
  }
  return cleaned;
};

const tenantDocFilter = (req, id, extra = {}) => {
  const filter = { _id: id, ...extra };
  const tenantId = getTenantId(req);
  if (tenantId) {
    filter.institutionId = tenantId;
  } else if (req?.user?.role !== 'SUPER_ADMIN') {
    filter.institutionId = null;
  }
  return filter;
};

module.exports = {
  buildInstitutionBranding,
  getTenantId,
  requireTenantId,
  applyTenantFilter,
  withTenantData,
  tenantDocFilter,
};
