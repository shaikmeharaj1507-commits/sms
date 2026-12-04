const EventEmitter = require('events');

const realtimeEmitter = new EventEmitter();
realtimeEmitter.setMaxListeners(250);

/**
 * Emit a role/user-scoped real-time SSE event.
 * @param {object} opts
 * @param {string} opts.event Event topic name (e.g. 'leave_updated', 'student_updated')
 * @param {string[]} [opts.roles] Target role names ('*' for all authenticated users)
 * @param {string[]} [opts.emails] Specific target user/student emails
 * @param {object} [opts.data] Event metadata payload
 */
const emitRealtimeEvent = ({ event, roles = [], emails = [], data = {} }) => {
  realtimeEmitter.emit('realtime_event', {
    event,
    roles: (roles || []).map((r) => String(r).toUpperCase().trim()),
    emails: (emails || []).filter(Boolean).map((e) => String(e).toLowerCase().trim()),
    data,
    timestamp: Date.now(),
  });
};

module.exports = { realtimeEmitter, emitRealtimeEvent };
