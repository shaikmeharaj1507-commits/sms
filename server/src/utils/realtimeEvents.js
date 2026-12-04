const EventEmitter = require('events');
const { tenantStorage } = require('./tenantContext');

const realtimeEmitter = new EventEmitter();
realtimeEmitter.setMaxListeners(250);

/**
 * Emit a tenant- and role/user-scoped real-time SSE event.
 */
const emitRealtimeEvent = ({ event, roles = [], emails = [], data = {}, institutionId = null }) => {
  const store = tenantStorage.getStore();
  const resolvedInstitutionId = institutionId || store?.tenantId || null;

  realtimeEmitter.emit('realtime_event', {
    event,
    institutionId: resolvedInstitutionId ? String(resolvedInstitutionId) : null,
    roles: (roles || []).map((r) => String(r).toUpperCase().trim()),
    emails: (emails || []).filter(Boolean).map((e) => String(e).toLowerCase().trim()),
    data,
    timestamp: Date.now(),
  });
};

module.exports = { realtimeEmitter, emitRealtimeEvent };
