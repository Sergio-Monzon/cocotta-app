import { expect, test } from '@playwright/test';

import { WEB_URL } from '../support/environment';

const HOME = `${WEB_URL}/`;

// The routes of the web with wouter (ADR-0012, T10.1). The server answers any address with the app,
// and the app decides what it shows. No service worker here: these tests are about the router, and
// the worker, which also answers any address with the app, has its own tests.
test.use({ serviceWorkers: 'block' });

test('takes a deep link to an address that it does not know to the home page, in its place', async ({
  page,
}) => {
  await page.goto('/');
  const entries = await page.evaluate(() => window.history.length);

  await page.goto('/no/such/page');

  await expect(page).toHaveURL(HOME);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Cocotta');
  // One entry for the load of the deep link, and none for the way home, which took its place: so
  // «Atrás» never brings the unknown address back.
  expect(await page.evaluate(() => window.history.length)).toBe(entries + 1);
});

// D-HEADERLINK: each screen has one `h1`, its own, and «Cocotta» in the header is a link home.
test('shows one title on the home page, and «Cocotta» in the header as a link home', async ({
  page,
}) => {
  await page.goto('/');

  await expect(page.locator('h1')).toHaveCount(1);
  await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toHaveText('Cocotta');
  const home = page.getByRole('banner').getByRole('link', { name: 'Cocotta' });
  await expect(home).toHaveAttribute('href', '/');
  await expect(page.getByRole('banner').getByRole('heading')).toHaveCount(0);
});

test('goes home from the header without loading the document again', async ({ page }) => {
  await page.goto('/a/deep/link');
  await expect(page).toHaveURL(HOME);
  // A mark on this document, which a new load would wipe out.
  await page.evaluate(() => {
    (window as { routesMark?: string }).routesMark = 'still here';
  });
  const entries = await page.evaluate(() => window.history.length);

  await page.getByRole('banner').getByRole('link', { name: 'Cocotta' }).click();

  await expect(page).toHaveURL(HOME);
  expect(await page.evaluate(() => (window as { routesMark?: string }).routesMark)).toBe(
    'still here',
  );
  // A link to the page that is open takes its place in the history, as the browser does.
  expect(await page.evaluate(() => window.history.length)).toBe(entries);
});
