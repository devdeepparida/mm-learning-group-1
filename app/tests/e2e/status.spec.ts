import { test, expect } from '@playwright/test';

// Backend calls are mocked via page.route() — no live database/API is
// available in this verification environment. Polling uses a ~4s base
// interval (see app/src/hooks/useQueuePolling.js), so assertions on the
// second poll use Playwright's auto-waiting rather than manual sleeps.

const API_BASE_URL = 'http://localhost:4000';

test.describe('Queue status page', () => {
  test('shows current position and estimated wait', async ({ page }) => {
    await page.route(`${API_BASE_URL}/checkins/ticket-abc`, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ position: 4, estimatedWaitMin: 12, status: 'waiting' }),
      });
    });

    await page.goto('/status/ticket-abc');

    await expect(page.getByText('You are')).toBeVisible();
    await expect(page.getByText('#4')).toBeVisible();
    await expect(page.getByText('Estimated wait: 12 minutes.')).toBeVisible();
  });

  test('position decreases automatically on the next poll without a manual refresh (AC3)', async ({ page }) => {
    // Time-based (not call-count-based) response switch: React 19 StrictMode
    // double-invokes effects on mount in dev, which would otherwise make an
    // early request-count check flaky. Serving position 4 until 2s after the
    // route is first hit, then position 3, reliably models "the next poll
    // (base ~4s) picks up a changed queue state" regardless of how many
    // requests the initial mount fires.
    let startedAt: number | null = null;
    await page.route(`${API_BASE_URL}/checkins/ticket-live`, async (route) => {
      if (startedAt === null) startedAt = Date.now();
      const position = Date.now() - startedAt < 2000 ? 4 : 3;
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ position, estimatedWaitMin: position * 3, status: 'waiting' }),
      });
    });

    await page.goto('/status/ticket-live');

    await expect(page.getByText('#4')).toBeVisible();
    // Wait for the next poll (base 4s +/-500ms jitter) to land, well within
    // the polling interval + test timeout margin, no waitForTimeout used.
    await expect(page.getByText('#3')).toBeVisible({ timeout: 10_000 });
  });

  test('shows a not-found message for an unknown or cancelled ticket', async ({ page }) => {
    await page.route(`${API_BASE_URL}/checkins/gone-ticket`, async (route) => {
      await route.fulfill({ status: 404, contentType: 'application/json', body: JSON.stringify({ error: 'not found' }) });
    });

    await page.goto('/status/gone-ticket');

    await expect(page.getByRole('alert')).toHaveText("We couldn't find this ticket. It may have been cancelled.");
  });

  test('cancelling leaves the queue and navigates back to check-in (AC5)', async ({ page }) => {
    await page.route(`${API_BASE_URL}/checkins/ticket-cancel`, async (route) => {
      if (route.request().method() === 'DELETE') {
        await route.fulfill({ status: 204 });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ position: 2, estimatedWaitMin: 6, status: 'waiting' }),
      });
    });

    await page.goto('/status/ticket-cancel');
    await expect(page.getByText('#2')).toBeVisible();

    await page.getByRole('button', { name: 'Leave the queue' }).click();

    await expect(page).toHaveURL(/\/checkin$/);
  });
});
