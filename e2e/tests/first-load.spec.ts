import { expect, test, type Page } from '@playwright/test';

import { signInWith, signUpOnboarded } from '../support/accounts';
import { API_URL } from '../support/environment';
import { expectAnsweredHome } from '../support/home';

// What the first load of the page asks for, and when (ADR-0007): `public/theme.js` asks early for the
// lists of the home page, and the SDK of the session lets them pass where nobody has signed in.

const RECIPES = `GET ${API_URL}/public/recipes`;
const COLLECTIONS = `GET ${API_URL}/public/collections`;
/** The chunks of the SDK of Identity Platform, by the name that the build gives them. */
const SDK = /\/assets\/index\.esm-/;

/** What reaches the network, in order. An answer that the page already has is not there twice. */
function requestsOf(page: Page): string[] {
  const requests: string[] = [];
  page.on('request', (request) => {
    requests.push(`${request.method()} ${request.url()}`);
  });
  return requests;
}

const toApi = (requests: readonly string[]) =>
  requests.filter((request) => request.includes(API_URL)).sort();

test('the home page asks for each list once, before its JavaScript has run', async ({ page }) => {
  const requests = requestsOf(page);
  const warnings: string[] = [];
  page.on('console', (message) => {
    if (/preload/i.test(message.text())) warnings.push(message.text());
  });
  let ran = false;
  // The JavaScript of the page waits here until both lists are on their way.
  await page.route(/\/assets\/index-[^/]*\.js$/, async (route) => {
    await expect.poll(() => toApi(requests)).toEqual([COLLECTIONS, RECIPES]);
    ran = true;
    await route.continue();
  });

  await page.goto('/');
  await expectAnsweredHome(page);

  expect(ran).toBe(true);
  // With another address, or asked for in another way, the browser would have asked again.
  expect(toApi(requests)).toEqual([COLLECTIONS, RECIPES]);
  expect(warnings).toEqual([]);
});

test('another page does not ask for them', async ({ page }) => {
  const requests = requestsOf(page);

  await page.goto('/sign-in');
  await expect(page.getByRole('heading', { level: 1, name: 'Iniciar sesión' })).toBeVisible();

  expect(toApi(requests)).toEqual([]);
});

test('the session arrives after the lists where nobody has signed in, and at once where someone has', async ({
  page,
  request,
}) => {
  const account = await signUpOnboarded(request);
  const requests = requestsOf(page);
  const sdk = () => requests.filter((each) => SDK.test(each)).length;

  let release: () => void = () => undefined;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(`${API_URL}/public/*`, async (route) => {
    await held;
    await route.continue();
  });
  await page.goto('/', { waitUntil: 'commit' });
  // It offers to sign in without knowing the session, which has not been asked for.
  const signIn = page.getByRole('banner').getByRole('link', { name: 'Iniciar sesión' });
  await expect(signIn).toBeVisible();
  expect(sdk()).toBe(0);
  release();
  await expectAnsweredHome(page);
  await expect.poll(sdk).toBeGreaterThan(0);

  await signIn.click();
  await signInWith(page, account);
  await expectAnsweredHome(page);
  requests.length = 0;
  await page.reload();
  await expectAnsweredHome(page);
  await expect(signIn).toHaveCount(0);
  await expect.poll(sdk).toBeGreaterThan(0);
  // Also with a session: the page asks for the lists before it knows it, so without its token.
  const lists = requests.filter((each) => each === RECIPES || each === COLLECTIONS);
  expect(lists.sort()).toEqual([COLLECTIONS, RECIPES]);
});
