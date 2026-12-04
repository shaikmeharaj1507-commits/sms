export type NotificationScope = 'platform' | 'campus';

const MAX_TRACKED_IDS = 250;

const getStorageKey = (scope: NotificationScope, userKey?: string) => {
  const safeKey = String(userKey || 'default')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._@-]/g, '_');
  return `eduos_seen_alerts_${scope}_${safeKey}`;
};

export const getSeenAlertIds = (scope: NotificationScope, userKey?: string): Set<string> => {
  if (typeof window === 'undefined' || !window.localStorage) {
    return new Set();
  }
  try {
    const raw = window.localStorage.getItem(getStorageKey(scope, userKey));
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.map(String));
  } catch {
    return new Set();
  }
};

export const markAlertIdsSeen = (
  scope: NotificationScope,
  ids: string[],
  userKey?: string,
  emitEvent = true
) => {
  if (typeof window === 'undefined' || !window.localStorage || !ids.length) {
    return;
  }
  try {
    const existing = Array.from(getSeenAlertIds(scope, userKey));
    const merged = Array.from(new Set([...ids.filter(Boolean).map(String), ...existing])).slice(0, MAX_TRACKED_IDS);
    window.localStorage.setItem(getStorageKey(scope, userKey), JSON.stringify(merged));
    if (emitEvent) {
      const eventName = scope === 'platform' ? 'eduos_platform_notices_updated' : 'eduos_notices_updated';
      window.dispatchEvent(new Event(eventName));
    }
  } catch {
    // Ignore storage quota errors safely
  }
};
