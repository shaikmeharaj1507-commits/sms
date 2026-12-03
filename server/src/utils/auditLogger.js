const AuditLog = require('../models/AuditLog');

exports.logAudit = async ({ actor, actorEmail = '', actorRole = 'SYSTEM', action, resource, req = null }) => {
  try {
    const ip = req ? (req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '127.0.0.1') : '127.0.0.1';
    const eventId = `LOG-${Date.now().toString().slice(-6)}${Math.floor(10 + Math.random() * 89)}`;
    await AuditLog.create({
      eventId,
      actor: actor || 'System User',
      actorEmail,
      actorRole,
      action,
      resource,
      ip: String(ip),
    });
  } catch (err) {
    // Non-blocking audit logger
    console.error('[AuditLog] Error recording log:', err.message);
  }
};
