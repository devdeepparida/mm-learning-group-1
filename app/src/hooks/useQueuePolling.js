import { useEffect, useRef, useState } from 'react';

// Fixed 4s base interval with +/-500ms per-client jitter (Key Technology
// Decision, docs/architecture.md), configurable via a value the API could
// later supply — kept as constants here for now since no such config
// endpoint exists yet.
export const BASE_INTERVAL_MS = 4000;
export const JITTER_MS = 500;

function jitteredDelay(baseMs, jitterMs) {
  const offset = Math.random() * jitterMs * 2 - jitterMs;
  return Math.max(0, baseMs + offset);
}

/**
 * Repeatedly calls `fetchFn` on a jittered interval and exposes the latest
 * data/error/loading state. `fetchFn` should return a Promise resolving to
 * the data to display. Polling stops if `enabled` is false (e.g. once a
 * ticket is cancelled) or the component unmounts.
 */
export default function useQueuePolling(fetchFn, {
  enabled = true,
  baseIntervalMs = BASE_INTERVAL_MS,
  jitterMs = JITTER_MS,
} = {}) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const fetchFnRef = useRef(fetchFn);
  fetchFnRef.current = fetchFn;

  useEffect(() => {
    if (!enabled) {
      setIsLoading(false);
      return undefined;
    }

    let cancelled = false;
    let timeoutId;

    async function poll() {
      try {
        const result = await fetchFnRef.current();
        if (!cancelled) {
          setData(result);
          setError(null);
          setIsLoading(false);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err);
          setIsLoading(false);
        }
      } finally {
        if (!cancelled) {
          timeoutId = setTimeout(poll, jitteredDelay(baseIntervalMs, jitterMs));
        }
      }
    }

    poll();

    return () => {
      cancelled = true;
      clearTimeout(timeoutId);
    };
  }, [enabled, baseIntervalMs, jitterMs]);

  return { data, error, isLoading };
}
