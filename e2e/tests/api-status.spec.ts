import { expect, test } from '@playwright/test';

import { HEALTH_URL, whileServiceIsStopped } from '../support/environment';

const FAILURE = 'Error: no hemos podido conectar con la API.';

test.describe('API status on the page', () => {
  test('shows the answer that the API really sent', async ({ page }) => {
    // A request that CORS refuses never counts as a response, so this also fails in that case.
    const answer = page.waitForResponse(HEALTH_URL, { timeout: 30_000 });

    await page.goto('/');

    // The answer as it reached the browser, and then the same value on screen.
    const response = await answer;
    expect(response.status()).toBe(200);
    expect(await response.json()).toEqual({ status: 'ok' });
    await expect(page.getByRole('status')).toHaveText('Hecho: la API responde: ok.');
  });

  test('shows the failure when the API is not running', async ({ page }) => {
    await whileServiceIsStopped('api', async () => {
      // The real condition, not a simulated one: nothing answers at the API's address.
      await expect(fetch(HEALTH_URL, { signal: AbortSignal.timeout(10_000) })).rejects.toThrow();

      await page.goto('/');

      // The page waits up to 15 s for an answer before it gives up.
      await expect(page.getByRole('alert')).toContainText(FAILURE, { timeout: 30_000 });
      await expect(page.getByText('la API responde')).toHaveCount(0);
    });
  });
});
