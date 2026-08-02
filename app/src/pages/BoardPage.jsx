import { useCallback } from 'react';
import { useParams } from 'react-router-dom';
import useQueuePolling from '../hooks/useQueuePolling';
import { getQueueBoard } from '../api/checkinsClient';

// Shared/Kiosk Display (/board/:queueId) — AC6: anonymized ticket
// numbers/positions only, no patient names or other PII. Kiosk-friendly
// styling (large text, no per-patient interactive actions) per NFR
// Usability.
export default function BoardPage() {
  const { queueId } = useParams();
  const fetchBoard = useCallback(() => getQueueBoard(queueId), [queueId]);
  const { data, error, isLoading } = useQueuePolling(fetchBoard);

  return (
    <main className="board-page">
      <h1>Now serving — {queueId}</h1>

      {isLoading && <p>Loading queue…</p>}
      {error && <p role="alert">Unable to load the queue board right now.</p>}

      {!isLoading && !error && (
        <ul aria-live="polite" className="board-list">
          {data && data.length > 0 ? (
            data.map((entry) => (
              <li key={entry.ticketNumber} className="board-entry">
                <span className="board-ticket">Ticket #{entry.ticketNumber}</span>
                <span className="board-position">Position {entry.position}</span>
              </li>
            ))
          ) : (
            <li>No one is currently waiting.</li>
          )}
        </ul>
      )}
    </main>
  );
}
