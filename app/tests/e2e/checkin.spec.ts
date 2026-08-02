import { test, expect } from '@playwright/test';

// Backend calls are mocked via page.route() — no live database/API is
// available in this verification environment (see server/README.md "Known
// local-environment limitation"). These tests exercise the real rendered
// CheckinPage component and its client-side logic against controlled,
// deterministic API responses.

const API_BASE_URL = 'http://localhost:4000';

test.describe('Check-in page', () => {
  test('shows a client-side validation error when no code or name+DOB is entered', async ({ page }) => {
    await page.goto('/checkin');
    await page.getByRole('button', { name: 'Check in' }).click();

    await expect(page.getByRole('alert')).toHaveText(
      'Enter either your confirmation code, or your name and date of birth.',
    );
  });

  test('successful check-in navigates to the status page with a ticket (AC1)', async ({ page }) => {
    await page.route(`${API_BASE_URL}/checkins`, async (route) => {
      await route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({ ticketId: 'ticket-123', position: 4, estimatedWaitMin: 12 }),
      });
    });

    await page.goto('/checkin');
    await page.getByLabel('Confirmation code').fill('ABC123');
    await page.getByRole('button', { name: 'Check in' }).click();

    await expect(page).toHaveURL(/\/status\/ticket-123$/);
  });

  test('shows a clear, non-technical error and preserves entered data on no-match (AC2)', async ({ page }) => {
    await page.route(`${API_BASE_URL}/checkins`, async (route) => {
      await route.fulfill({
        status: 404,
        contentType: 'application/json',
        body: JSON.stringify({ error: "We couldn't find a matching appointment for today. Please check your details and try again." }),
      });
    });

    await page.goto('/checkin');
    await page.getByLabel('Full name').fill('Jane Doe');
    await page.getByLabel('Date of birth').fill('1990-01-01');
    await page.getByRole('button', { name: 'Check in' }).click();

    await expect(page.getByRole('alert')).toHaveText(
      "We couldn't find a matching appointment for today. Please check your details and try again.",
    );
    // Entered data must not be cleared so the patient can retry (AC2).
    await expect(page.getByLabel('Full name')).toHaveValue('Jane Doe');
    await expect(page.getByLabel('Date of birth')).toHaveValue('1990-01-01');
  });

  test('duplicate check-in returns the existing ticket instead of erroring (AC4)', async ({ page }) => {
    await page.route(`${API_BASE_URL}/checkins`, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ ticketId: 'existing-ticket-9', position: 2, estimatedWaitMin: 6 }),
      });
    });

    await page.goto('/checkin');
    await page.getByLabel('Confirmation code').fill('DUPE1');
    await page.getByRole('button', { name: 'Check in' }).click();

    await expect(page).toHaveURL(/\/status\/existing-ticket-9$/);
  });

  test('shows a generic error and stays on the form for a server-side failure', async ({ page }) => {
    await page.route(`${API_BASE_URL}/checkins`, async (route) => {
      await route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ error: 'internal' }) });
    });

    await page.goto('/checkin');
    await page.getByLabel('Confirmation code').fill('ABC123');
    await page.getByRole('button', { name: 'Check in' }).click();

    await expect(page.getByRole('alert')).toHaveText('Something went wrong submitting your check-in. Please try again.');
    await expect(page).toHaveURL(/\/checkin$/);
  });
});
