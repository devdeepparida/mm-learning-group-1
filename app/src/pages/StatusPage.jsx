import { useCallback, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import useQueuePolling from '../hooks/useQueuePolling';
import { cancelCheckin, getCheckinStatus } from '../api/checkinsClient';

// Queue Status View (/status/:ticketId) — AC3 (live position updates via
// polling, no manual refresh needed), AC5 (patient can cancel/leave the
// queue). Accessible: aria-live region announces position/wait changes to
// screen readers without stealing focus (NFR Accessibility, WCAG 2.1 AA).
export default function StatusPage() {
  const { ticketId } = useParams();
  const navigate = useNavigate();
  const [isCancelling, setIsCancelling] = useState(false);
  const [cancelError, setCancelError] = useState(null);
  const [cancelled, setCancelled] = useState(false);

  const fetchStatus = useCallback(() => getCheckinStatus(ticketId), [ticketId]);
  const { data, error, isLoading } = useQueuePolling(fetchStatus, { enabled: !cancelled });

  async function handleCancel() {
    setIsCancelling(true);
    setCancelError(null);
    try {
      await cancelCheckin(ticketId);
      setCancelled(true);
      navigate('/checkin');
    } catch {
      setCancelError('Could not cancel your check-in right now. Please try again.');
    } finally {
      setIsCancelling(false);
    }
  }

  if (isLoading) {
    return (
      <main>
        <h1>Your queue status</h1>
        <p>Loading your status…</p>
      </main>
    );
  }

  if (error || !data) {
    return (
      <main>
        <h1>Your queue status</h1>
        <p role="alert">We couldn't find this ticket. It may have been cancelled.</p>
      </main>
    );
  }

  return (
    <main>
      <h1>Your queue status</h1>
      <div aria-live="polite">
        <p>
          You are <strong>#{data.position}</strong> in line.
        </p>
        <p>Estimated wait: {data.estimatedWaitMin} minute{data.estimatedWaitMin === 1 ? '' : 's'}.</p>
      </div>

      <button type="button" onClick={handleCancel} disabled={isCancelling}>
        {isCancelling ? 'Leaving queue…' : 'Leave the queue'}
      </button>

      {cancelError && <p role="alert">{cancelError}</p>}
    </main>
  );
}
