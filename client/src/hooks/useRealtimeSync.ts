import { useEffect, useRef } from 'react';

/**
 * Subscribe to the role- and user-scoped SSE realtime stream and run `onUpdate`
 * when any matching topic arrives.
 */
export function useRealtimeSync(topics: string[], onUpdate: (eventName: string, payload: any) => void) {
  const onUpdateRef = useRef(onUpdate);
  onUpdateRef.current = onUpdate;
  const topicsKey = topics.join(',');

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) return;

    const apiBase = import.meta.env.VITE_API_BASE_URL || '/api/v1';
    const streamUrl = `${apiBase.replace(/\/+$/, '')}/realtime/stream?token=${encodeURIComponent(token)}`;
    const topicSet = new Set(topicsKey.split(',').filter(Boolean));

    const es = new EventSource(streamUrl);
    let debounceTimer: ReturnType<typeof setTimeout> | null = null;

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

    return () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      es.close();
    };
  }, [topicsKey]);
}
