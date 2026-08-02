import { test, expect } from '@playwright/test';

// Backend calls are mocked via page.route() — no live database/API is
// available in this verification environment.

const API_BASE_URL = 'http://localhost:4000';

test.describe('Shared/kiosk board display', () => {
  test('shows only ticket numbers and positions, no patient names or other PII (AC6)', async ({ page }) => {
    await page.route(`${API_BASE_URL}/queues/clinic-a-main/board`, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          { ticketNumber: 101, position: 1 },
          { ticketNumber: 102, position: 2 },
        ]),
      });
    });

    await page.goto('/board/clinic-a-main');

    await expect(page.getByText('Ticket #101')).toBeVisible();
    await expect(page.getByText('Position 1')).toBeVisible();
    await expect(page.getByText('Ticket #102')).toBeVisible();
    await expect(page.getByText('Position 2')).toBeVisible();

    // No patient-identifying text (name/DOB) should ever appear on the board.
    const bodyText = await page.locator('main.board-page').innerText();
    expect(bodyText).not.toMatch(/Jane|Doe|\d{4}-\d{2}-\d{2}/);
  });

  test('shows an empty-state message when no one is waiting', async ({ page }) => {
    await page.route(`${API_BASE_URL}/queues/clinic-a-main/board`, async (route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([]) });
    });

    await page.goto('/board/clinic-a-main');

    await expect(page.getByText('No one is currently waiting.')).toBeVisible();
  });

  test('shows an error message when the board cannot be loaded', async ({ page }) => {
    await page.route(`${API_BASE_URL}/queues/clinic-a-main/board`, async (route) => {
      await route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ error: 'internal' }) });
    });

    await page.goto('/board/clinic-a-main');

    await expect(page.getByRole('alert')).toHaveText('Unable to load the queue board right now.');
  });
});
