import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import BoardPage from './BoardPage';
import * as checkinsClient from '../api/checkinsClient';

vi.mock('../api/checkinsClient');

function renderBoardPage() {
  return render(
    <MemoryRouter initialEntries={['/board/clinic-a-main']}>
      <Routes>
        <Route path="/board/:queueId" element={<BoardPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('BoardPage', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders only ticket numbers and positions — no patient names (AC6)', async () => {
    checkinsClient.getQueueBoard.mockResolvedValue([
      { ticketNumber: 3, position: 1 },
      { ticketNumber: 7, position: 2 },
    ]);

    renderBoardPage();

    await waitFor(() => expect(screen.getByText(/ticket #3/i)).toBeInTheDocument());
    expect(screen.getByText(/ticket #7/i)).toBeInTheDocument();
    expect(screen.queryByText(/jane/i)).not.toBeInTheDocument();
  });

  it('shows an empty-queue message when no one is waiting', async () => {
    checkinsClient.getQueueBoard.mockResolvedValue([]);
    renderBoardPage();
    await waitFor(() => expect(screen.getByText(/no one is currently waiting/i)).toBeInTheDocument());
  });
});
