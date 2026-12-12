const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const User = require('../models/User');
const Institution = require('../models/Institution');
const RefreshSession = require('../models/RefreshSession');
const { getAccessSecret } = require('../config/jwt');
const { tenantStorage } = require('../utils/tenantContext');
const { demoStateAt, refreshDemoState } = require('../utils/demoTrial');

const protect = async (req, res, next) => {
  let token;

  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    try {
      token = req.headers.authorization.split(' ')[1];
      const decoded = jwt.verify(token, getAccessSecret());
      req.authSessionId = decoded.sid || null;

      const user = await User.findById(decoded.id).select('-password');
      if (!user) {
        return res.status(401).json({ success: false, message: 'User no longer exists' });
      }
      if (!user.isActive) {
        return res.status(403).json({ success: false, message: 'Account is deactivated' });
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
      if (!decoded.sid || !(await RefreshSession.exists({
        sessionId: decoded.sid,
        userId: user._id,
        revokedAt: null,
        expiresAt: { $gt: new Date() },
      }))) {
        return res.status(401).json({ success: false, message: 'Session is invalid or has expired. Please sign in again.' });
      }

      req.user = user;
      if (req.user.role === 'PARENT') {
        req.user.studentEmail = user.linkedStudentEmail || '';
      }

      if (req.user.role === 'SUPER_ADMIN') {
        req.isSuperAdmin = true;
        const requestedInst = req.headers['x-institution-id'] || req.query.institutionId;
        if (requestedInst && mongoose.Types.ObjectId.isValid(String(requestedInst))) {
          req.tenantId = new mongoose.Types.ObjectId(String(requestedInst));
          req.institution = await Institution.findById(req.tenantId);
        } else {
          req.tenantId = null;
          req.institution = null;
        }
        return tenantStorage.run(
          {
            tenantId: req.tenantId,
            isSuperAdmin: true,
            userId: user._id,
            role: req.user.role,
          },
          () => next()
        );
      }

      req.isSuperAdmin = false;

      if (!user.institutionId) {
        return res.status(403).json({
          success: false,
          code: 'NO_INSTITUTION',
          message: 'Your account is not assigned to an active institution. Please contact your administrator.',
        });
      }

      let institution = await Institution.findById(user.institutionId);
      if (!institution) {
        return res.status(403).json({
          success: false,
          code: 'INSTITUTION_NOT_FOUND',
          message: 'Your assigned institution could not be found.',
        });
      }

      institution = await refreshDemoState(institution);
      const demoState = demoStateAt(institution);
      if (demoState === 'PENDING_REVIEW') {
        return res.status(403).json({ success: false, code: 'DEMO_PENDING_REVIEW', message: 'Your institution demo request is awaiting Super Admin review.' });
      }
      if (demoState === 'REJECTED') {
        return res.status(403).json({ success: false, code: 'DEMO_APPLICATION_REJECTED', message: institution.demoReviewNote || 'The institution demo request was not approved.' });
      }
      if (demoState === 'LOCKED') {
        return res.status(403).json({ success: false, code: 'DEMO_EXPIRED', message: 'The demo and grace period have ended. Contact the platform administrator to restore institution access.' });
      }

      if (institution.isActive === false && demoState !== 'GRACE') {
        return res.status(403).json({
          success: false,
          code: 'INSTITUTION_SUSPENDED',
          message:
            institution.suspendedReason ||
            'Access to this institution has been suspended by the platform administrator.',
        });
      }

      req.tenantId = institution._id;
      req.institution = institution;

      return tenantStorage.run(
        {
          tenantId: institution._id,
          isSuperAdmin: false,
          userId: user._id,
          role: req.user.role,
        },
        () => next()
      );
    } catch (error) {
      return res.status(401).json({ success: false, message: 'Not authorized, token failed' });
    }
  }

  return res.status(401).json({ success: false, message: 'Not authorized, no token provided' });
};

const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Role '${req.user ? req.user.role : 'Guest'}' is not authorized to access this resource`,
      });
    }
    return next();
  };
};

module.exports = { protect, authorize };
