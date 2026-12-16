import { expect, test, type Page } from '@playwright/test';

import { API_URL, HEALTH_URL } from '../support/environment';

const ANSWERED = 'Hecho: la API responde: ok.';
const FAILURE = 'Error: no hemos podido conectar con la API.';

/** Loads the page and waits until the service worker is active and in control of it. */
async function loadUntilServiceWorkerControls(page: Page) {
  await page.goto('/');
  await expect(page.getByRole('status')).toHaveText(ANSWERED);
  await expect
    .poll(() => page.evaluate(async () => (await navigator.serviceWorker.ready).active?.state))
    .toBe('activated');
  // The worker takes control of the open page as soon as it activates (`clientsClaim`).
  await expect
    .poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null))
    .toBe(true);
}

/** Every address stored in the Cache Storage of the web's origin, from every cache. */
function cachedUrls(page: Page): Promise<string[]> {
  return page.evaluate(async () => {
    const urls: string[] = [];
    for (const name of await caches.keys()) {
      const cache = await caches.open(name);
      for (const request of await cache.keys()) urls.push(request.url);
    }
    return urls;
  });
}

// ADR-0002: the worker keeps the app shell so that the page opens with no network, and nothing of
// the API, so that the page never shows an old answer as if it were current. Each test loads the
// page again once the worker is in control: from then on it sees every request of the page, so
// that is the load where it could answer for the API or store its answer.
test.describe('service worker', () => {
  test('activates, and neither stores nor answers requests to the API', async ({ page }) => {
    await loadUntilServiceWorkerControls(page);

    const apiAnswer = page.waitForResponse(HEALTH_URL);
    const shell = await page.reload();
    const apiResponse = await apiAnswer;
    await expect(page.getByRole('status')).toHaveText(ANSWERED);

    const cached = await cachedUrls(page);
    const paths = cached.map((url) => new URL(url).pathname);
    expect(paths).toContain('/index.html');
    // The script that sets the theme before the first paint, so that the page also opens offline
    // with the choices of ACC-1 (ADR-0010).
    expect(paths).toContain('/theme.js');
    expect(cached.filter((url) => url.startsWith(API_URL))).toEqual([]);
    // The page itself comes from the worker, which proves that it is in control, and the API's
    // answer comes from the network, untouched by the worker.
    expect(shell?.fromServiceWorker()).toBe(true);
    expect(apiResponse.fromServiceWorker()).toBe(false);
  });

  test('opens with no network, and shows the failure instead of the last answer', async ({
    page,
    context,
  }) => {
    await loadUntilServiceWorkerControls(page);
    // A real answer under the worker, which is exactly what must not come back once offline.
    await page.reload();
    await expect(page.getByRole('status')).toHaveText(ANSWERED);

    await context.setOffline(true);
    const shell = await page.reload();

    expect(shell?.fromServiceWorker()).toBe(true);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Cocotta');
    await expect(page.getByRole('alert')).toContainText(FAILURE);
    await expect(page.getByText('la API responde')).toHaveCount(0);
  });

  // ADR-0012: a deep link, such as the link of an email, opens the app with no network too. The
  // worker answers every address but `/licenses/` with the app shell (`navigateFallback`), and the
  // app's router decides what to show: here, home, since the app does not know this address.
  test('opens a deep link with no network, through the app shell', async ({ page, context }) => {
    await loadUntilServiceWorkerControls(page);

    await context.setOffline(true);
    const shell = await page.goto('/a/deep/link');

    expect(shell?.fromServiceWorker()).toBe(true);
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Cocotta');
  });
});
