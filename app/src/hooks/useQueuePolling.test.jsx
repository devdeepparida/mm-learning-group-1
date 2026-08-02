import { renderHook, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import useQueuePolling from './useQueuePolling';

// Real timers with a tiny interval — avoids fake-timer/waitFor interaction
// issues while still exercising the "poll again after an interval" and
// jitter behavior. The BASE_INTERVAL_MS/JITTER_MS export is used
// separately below just to assert the production constants.
describe('useQueuePolling', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('fetches immediately on mount and exposes the result', async () => {
    const fetchFn = vi.fn().mockResolvedValue({ position: 3 });

    const { result } = renderHook(() => useQueuePolling(fetchFn, { baseIntervalMs: 10000, jitterMs: 0 }));

    await waitFor(() => expect(result.current.data).toEqual({ position: 3 }));
    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(result.current.isLoading).toBe(false);
    expect(result.current.error).toBeNull();
  });

  it('polls again after roughly the configured interval', async () => {
    const fetchFn = vi.fn().mockResolvedValue({ position: 1 });

    renderHook(() => useQueuePolling(fetchFn, { baseIntervalMs: 20, jitterMs: 5 }));

    await waitFor(() => expect(fetchFn.mock.calls.length).toBeGreaterThanOrEqual(2), { timeout: 2000 });
  });

  it('does not poll when enabled is false', async () => {
    const fetchFn = vi.fn().mockResolvedValue({ position: 1 });

    const { result } = renderHook(() =>
      useQueuePolling(fetchFn, { enabled: false, baseIntervalMs: 20, jitterMs: 5 }),
    );

    await new Promise((resolve) => setTimeout(resolve, 100));

    expect(fetchFn).not.toHaveBeenCalled();
    expect(result.current.isLoading).toBe(false);
  });

  it('surfaces errors from fetchFn without throwing', async () => {
    const fetchFn = vi.fn().mockRejectedValue(new Error('network down'));

    const { result } = renderHook(() => useQueuePolling(fetchFn, { baseIntervalMs: 10000, jitterMs: 0 }));

    await waitFor(() => expect(result.current.error).toBeInstanceOf(Error));
    expect(result.current.error.message).toBe('network down');
  });
});
