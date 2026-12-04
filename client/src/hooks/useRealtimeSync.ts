import { useEffect, useRef } from 'react';
import { apiBaseURL, getAccessToken } from '../services/api';

/**
 * Subscribe to the role- and user-scoped SSE realtime stream and run `onUpdate`
 * when any matching topic arrives.
 */
export function useRealtimeSync(topics: string[], onUpdate: (eventName: string, payload: any) => void) {
  const onUpdateRef = useRef(onUpdate);
  onUpdateRef.current = onUpdate;
  const topicsKey = topics.join(',');

  useEffect(() => {
    const topicSet = new Set(topicsKey.split(',').filter(Boolean));
    let es: EventSource | null = null;
    let activeToken: string | null = null;
    let debounceTimer: ReturnType<typeof setTimeout> | null = null;

    const connect = () => {
      const token = getAccessToken();
      if (!token) {
        if (es) {
          es.close();
          es = null;
          activeToken = null;
        }
        return;
      }
      if (es && activeToken === token) return;
      if (es) {
        es.close();
        es = null;
      }
      activeToken = token;
      const streamUrl = `${apiBaseURL.replace(/\/+$/, '')}/realtime/stream?token=${encodeURIComponent(token)}`;
      es = new EventSource(streamUrl);
      es.onmessage = (evt) => {
        try {
          const parsed = JSON.parse(evt.data);
          if (!parsed?.event || parsed.event === 'connected') return;
          if (topicSet.size > 0 && !topicSet.has(parsed.event)) return;
          if (debounceTimer) clearTimeout(debounceTimer);
          debounceTimer = setTimeout(() => {
            onUpdateRef.current(parsed.event, parsed);
          }, 120);
        } catch {
          // ignore keepalive / non-JSON chunks
        }
      };
    };

    connect();
    window.addEventListener('eduos_auth_token_ready', connect);

    return () => {
      window.removeEventListener('eduos_auth_token_ready', connect);
      if (debounceTimer) clearTimeout(debounceTimer);
      if (es) es.close();
    };
  }, [topicsKey]);
}
