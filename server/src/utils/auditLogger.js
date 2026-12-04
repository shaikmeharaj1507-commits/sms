const AuditLog = require('../models/AuditLog');

exports.logAudit = async ({
  actor,
  actorEmail = '',
  actorRole = 'SYSTEM',
  action,
  resource,
  institutionId = null,
  req = null,
}) => {
  try {
    const ip = req ? (req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '127.0.0.1') : '127.0.0.1';
    const eventId = `LOG-${Date.now().toString().slice(-6)}${Math.floor(10 + Math.random() * 89)}`;
    const resolvedInstId =
      institutionId || req?.tenantId || (req?.user?.role !== 'SUPER_ADMIN' ? req?.user?.institutionId : null) || null;
    await AuditLog.create({
      eventId,
      actor: typeof actor === 'object' ? actor?.name || actor?.email || 'System User' : actor || 'System User',
      actorEmail: actorEmail || (typeof actor === 'object' ? actor?.email || '' : ''),
      actorRole: actorRole || (typeof actor === 'object' ? actor?.role || 'SYSTEM' : 'SYSTEM'),
      institutionId: resolvedInstId,
      action,
      resource,
      ip: String(ip),
    });
  } catch (err) {
    // Non-blocking audit logger
    console.error('[AuditLog] Error recording log:', err.message);
  }
};
