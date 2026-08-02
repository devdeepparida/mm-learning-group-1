import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import StatusPage from './StatusPage';
import * as checkinsClient from '../api/checkinsClient';

vi.mock('../api/checkinsClient');

function renderStatusPage(ticketId = 'ticket-1') {
  return render(
    <MemoryRouter initialEntries={[`/status/${ticketId}`]}>
      <Routes>
        <Route path="/status/:ticketId" element={<StatusPage />} />
        <Route path="/checkin" element={<div>Checkin page</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('StatusPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows position and estimated wait in an aria-live region (AC3)', async () => {
    checkinsClient.getCheckinStatus.mockResolvedValue({ position: 4, estimatedWaitMin: 12, status: 'waiting' });

    renderStatusPage();

    await waitFor(() => expect(screen.getByText(/#4/)).toBeInTheDocument());
    expect(screen.getByText(/12 minutes/i)).toBeInTheDocument();
    expect(screen.getByText(/#4/).closest('[aria-live]')).toBeTruthy();
  });

  it('shows a not-found message when the ticket has no data', async () => {
    checkinsClient.getCheckinStatus.mockRejectedValue(new Error('not found'));

    renderStatusPage();

    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(/couldn't find this ticket/i));
  });

  it('cancels the check-in and navigates back to /checkin on leave (AC5)', async () => {
    checkinsClient.getCheckinStatus.mockResolvedValue({ position: 2, estimatedWaitMin: 6, status: 'waiting' });
    checkinsClient.cancelCheckin.mockResolvedValue(null);

    renderStatusPage();

    await waitFor(() => expect(screen.getByText(/#2/)).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: /leave the queue/i }));

    await waitFor(() => expect(screen.getByText(/checkin page/i)).toBeInTheDocument());
    expect(checkinsClient.cancelCheckin).toHaveBeenCalledWith('ticket-1');
  });
});
