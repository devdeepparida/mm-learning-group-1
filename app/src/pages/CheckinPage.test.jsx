import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import CheckinPage from './CheckinPage';
import * as checkinsClient from '../api/checkinsClient';

vi.mock('../api/checkinsClient');

function renderCheckinPage() {
  return render(
    <MemoryRouter initialEntries={['/checkin']}>
      <Routes>
        <Route path="/checkin" element={<CheckinPage />} />
        <Route path="/status/:ticketId" element={<div>Status page</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('CheckinPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows a validation error and does not submit when nothing is filled in', () => {
    renderCheckinPage();
    fireEvent.click(screen.getByRole('button', { name: /check in/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/confirmation code, or your name/i);
    expect(checkinsClient.submitCheckin).not.toHaveBeenCalled();
  });

  it('submits confirmationCode and navigates to the status page on success (AC1)', async () => {
    checkinsClient.submitCheckin.mockResolvedValue({ ticketId: 'ticket-123' });
    renderCheckinPage();

    fireEvent.change(screen.getByLabelText(/confirmation code/i), { target: { value: 'ABC123' } });
    fireEvent.click(screen.getByRole('button', { name: /check in/i }));

    await waitFor(() => expect(screen.getByText(/status page/i)).toBeInTheDocument());
  });

  it('shows a non-technical error and keeps entered data on no-match (AC2)', async () => {
    const err = new Error('no match');
    err.status = 404;
    err.body = { error: "We couldn't find a matching appointment for today. Please check your details and try again." };
    checkinsClient.submitCheckin.mockRejectedValue(err);

    renderCheckinPage();
    fireEvent.change(screen.getByLabelText(/confirmation code/i), { target: { value: 'WRONG' } });
    fireEvent.click(screen.getByRole('button', { name: /check in/i }));

    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(/couldn't find/i));
    // Entered data must not be cleared so the patient can correct and retry.
    expect(screen.getByLabelText(/confirmation code/i)).toHaveValue('WRONG');
  });
});
