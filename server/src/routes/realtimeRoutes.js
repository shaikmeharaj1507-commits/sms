const express = require('express');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const RefreshSession = require('../models/RefreshSession');
const Institution = require('../models/Institution');
const { getAccessSecret } = require('../config/jwt');
const { realtimeEmitter } = require('../utils/realtimeEvents');
const { demoStateAt, refreshDemoState } = require('../utils/demoTrial');

const router = express.Router();

// GET /api/v1/realtime/stream?token=<jwt>
router.get('/stream', async (req, res) => {
  try {
    const authHeader = req.headers.authorization || '';
    const token = req.query.token || (authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '');
    if (!token) {
      return res.status(401).json({ success: false, message: 'Authentication token required.' });
    }

    const decoded = jwt.verify(String(token), getAccessSecret());
    if (!decoded.sid || !(await RefreshSession.exists({
      sessionId: decoded.sid,
      userId: decoded.id,
      revokedAt: null,
      expiresAt: { $gt: new Date() },
    }))) {
      return res.status(401).json({ success: false, message: 'Session is invalid or has expired.' });
    }
    const user = await User.findById(decoded.id)
      .select('role email linkedStudentEmail parentApproved isActive institutionId')
      .lean();
    if (!user || user.isActive === false) {
      return res.status(401).json({ success: false, message: 'User not active.' });
    }

    let institution = null;
    if (user.role !== 'SUPER_ADMIN') {
      institution = user.institutionId ? await Institution.findById(user.institutionId) : null;
      if (!institution) return res.status(403).json({ success: false, message: 'Institution access is unavailable.' });
      institution = await refreshDemoState(institution);
      const state = demoStateAt(institution);
      if (['PENDING_REVIEW', 'REJECTED', 'LOCKED'].includes(state) || institution.isActive === false) {
        return res.status(403).json({ success: false, code: state === 'LOCKED' ? 'DEMO_EXPIRED' : 'INSTITUTION_SUSPENDED', message: 'Institution access is unavailable.' });
      }
    }

    const userRole = String(user.role || '').toUpperCase().trim();
    const userInstitutionId = user.institutionId ? String(user.institutionId) : null;
    const userEmail = String(user.email || '').toLowerCase().trim();
    const childEmail =
      userRole === 'PARENT' && user.parentApproved !== false && user.linkedStudentEmail
        ? String(user.linkedStudentEmail).toLowerCase().trim()
        : '';

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.flushHeaders?.();

    res.write(`data: ${JSON.stringify({ event: 'connected', role: userRole })}\n\n`);

    const onEvent = (payload) => {
      if (!payload) return;
      if (userRole === 'SUPER_ADMIN') {
        // Super Admin only receives platform-level events explicitly targeted to SUPER_ADMIN (never school wildcard '*')
        if (!payload.roles.includes('SUPER_ADMIN')) {
          return;
        }
      } else {
        const allowBroadcast = payload.data?.targetAllInstitutions === true;
        if (
          !allowBroadcast &&
          (!payload.institutionId || !userInstitutionId || String(payload.institutionId) !== userInstitutionId)
        ) {
          return;
        }
      }
      const roleMatch =
        payload.roles.includes('*') ||
        payload.roles.includes(userRole);
      const emailMatch =
        payload.emails.includes(userEmail) ||
        (childEmail && payload.emails.includes(childEmail));

      if (!roleMatch && !emailMatch) return;

      // For TEACHER leave events scoped to specific assigned class teachers, enforce email match
      if (
        payload.event === 'leave_updated' &&
        userRole === 'TEACHER' &&
        !payload.emails.includes(userEmail) &&
        Array.isArray(payload.data?.assignedTeacherEmails) &&
        payload.data.assignedTeacherEmails.length > 0 &&
        !payload.data.assignedTeacherEmails.includes(userEmail)
      ) {
        return;
      }

      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    };

    realtimeEmitter.on('realtime_event', onEvent);
    const keepAlive = setInterval(async () => {
      try {
        const activeSession = await RefreshSession.exists({ sessionId: decoded.sid, userId: decoded.id, revokedAt: null, expiresAt: { $gt: new Date() } });
        let hasAccess = Boolean(activeSession);
        if (hasAccess && userRole !== 'SUPER_ADMIN') {
          let currentInstitution = await Institution.findById(userInstitutionId);
          if (currentInstitution) currentInstitution = await refreshDemoState(currentInstitution);
          const currentState = demoStateAt(currentInstitution);
          hasAccess = Boolean(currentInstitution && currentInstitution.isActive !== false && !['PENDING_REVIEW', 'REJECTED', 'LOCKED'].includes(currentState));
        }
        if (!hasAccess) { clearInterval(keepAlive); res.end(); return; }
        res.write(': ping\n\n');
      } catch { clearInterval(keepAlive); res.end(); }
    }, 25000);

    req.on('close', () => {
      clearInterval(keepAlive);
      realtimeEmitter.off('realtime_event', onEvent);
    });
  } catch (err) {
    if (!res.headersSent) {
      return res.status(401).json({ success: false, message: 'Invalid or expired stream token.' });
    }
  }
});

module.exports = router;
