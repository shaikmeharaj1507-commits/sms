const crypto = require('crypto');

// Ephemeral per-process fallback for local development when .env secrets are omitted.
// Production environments MUST define explicit JWT secrets in environment variables.
let devAccessFallback = null;
let devRefreshFallback = null;
let warnedAccess = false;
let warnedRefresh = false;

const isProduction = () => process.env.NODE_ENV === 'production';

const getAccessSecret = () => {
  const secret = process.env.JWT_ACCESS_SECRET || process.env.JWT_SECRET;
  if (secret && secret.trim().length > 0) {
    return secret.trim();
  }
  if (isProduction()) {
    throw new Error('CRITICAL: JWT_ACCESS_SECRET (or JWT_SECRET) must be set in production.');
  }
  if (!devAccessFallback) {
    devAccessFallback = crypto.randomBytes(32).toString('hex');
  }
  if (!warnedAccess) {
    warnedAccess = true;
    console.warn('[Auth] Warning: JWT_ACCESS_SECRET is not set. Using an ephemeral development secret for this process.');
  }
  return devAccessFallback;
};

const getRefreshSecret = () => {
  const secret = process.env.JWT_REFRESH_SECRET;
  if (secret && secret.trim().length > 0) {
    return secret.trim();
  }
  if (isProduction()) {
    throw new Error('CRITICAL: JWT_REFRESH_SECRET must be set in production.');
  }
  if (!devRefreshFallback) {
    devRefreshFallback = crypto.randomBytes(32).toString('hex');
  }
  if (!warnedRefresh) {
    warnedRefresh = true;
    console.warn('[Auth] Warning: JWT_REFRESH_SECRET is not set. Using an ephemeral development secret for this process.');
  }
  return devRefreshFallback;
};

module.exports = {
  getAccessSecret,
  getRefreshSecret,
};
