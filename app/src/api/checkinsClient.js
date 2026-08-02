// Thin fetch wrapper around the Queue API's check-in endpoints
// (docs/architecture.md > API Surface). Kept separate from the page
// components so it can be mocked in component tests and swapped/reused
// (e.g. by the Board page for the board endpoint).

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000';

async function parseJsonOrThrow(response) {
  let body = null;
  try {
    body = await response.json();
  } catch {
    // No JSON body (e.g. 204 responses) — that's fine.
  }

  if (!response.ok) {
    const error = new Error(body?.error || 'Request failed');
    error.status = response.status;
    error.body = body;
    throw error;
  }

  return body;
}

export async function submitCheckin({ queueId, patientName, dateOfBirth, confirmationCode }) {
  const response = await fetch(`${API_BASE_URL}/checkins`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ queueId, patientName, dateOfBirth, confirmationCode }),
  });
  return parseJsonOrThrow(response);
}

export async function getCheckinStatus(ticketId) {
  const response = await fetch(`${API_BASE_URL}/checkins/${ticketId}`);
  return parseJsonOrThrow(response);
}

export async function cancelCheckin(ticketId) {
  const response = await fetch(`${API_BASE_URL}/checkins/${ticketId}`, { method: 'DELETE' });
  if (!response.ok && response.status !== 204) {
    return parseJsonOrThrow(response);
  }
  return null;
}

export async function getQueueBoard(queueId) {
  const response = await fetch(`${API_BASE_URL}/queues/${queueId}/board`);
  return parseJsonOrThrow(response);
}
