import { expect, test, type Locator, type Page } from '@playwright/test';

import {
  accessibilityOf,
  keepAccessibilityOf,
  signInWith,
  signUpVerified,
} from '../support/accounts';
import { WEB_URL } from '../support/environment';

// ACC-1 with the account (D-ACCSYNC, D-ACCSYNCFAIL and D-ACCSYNCAPI; ADR-0010), against the API and
// the Auth emulator of Compose, with accounts made for each test. Never the account of the README:
// other tests sign in with it. No service worker: these tests are about what each load does.
test.use({ serviceWorkers: 'block' });

const SYSTEM = { theme: 'system', contrast: 'system', motion: 'system', textScale: 1 } as const;
const DEVICE = { ...SYSTEM, theme: 'dark', textScale: 1.5 } as const;
const ACCOUNT = { ...SYSTEM, contrast: 'more', motion: 'reduce' } as const;

interface Preferences {
  read(): Record<string, string | number>;
  save(choices: Record<string, string | number>): unknown;
  pendingAccount(): string | null;
}

/** Keeps choices on the device through `public/theme.js`, as the sheet does, and reloads. */
async function keepOnDevice(page: Page, choices: Record<string, string | number>): Promise<void> {
  await page.evaluate((kept) => {
    (window as { cocottaAccessibility?: Preferences }).cocottaAccessibility?.save(kept);
  }, choices);
}

/** What `public/theme.js` has now: the choices of the device, and the account they wait for. */
function deviceOf(page: Page) {
  return page.evaluate(() => {
    const preferences = (window as { cocottaAccessibility?: Preferences }).cocottaAccessibility;
    return { choices: preferences?.read(), pending: preferences?.pendingAccount() ?? null };
  });
}

/** Opens the sheet with the header button, as a person does. */
async function openSettings(page: Page): Promise<Locator> {
  await page.getByRole('banner').getByRole('button', { name: 'Accesibilidad' }).click();
  const sheet = page.getByRole('dialog', { name: 'Accesibilidad' });
  await expect(sheet).toBeVisible();
  return sheet;
}

function optionOf(sheet: Locator, group: string, name: string): Locator {
  return sheet.getByRole('group', { name: group }).getByRole('radio', { name });
}

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light', contrast: 'no-preference', reducedMotion: null });
});

test.describe('ACC-1 with the account', () => {
  test('a new account adopts the choices of the device at its first sign-in', async ({
    page,
    request,
  }) => {
    const account = await signUpVerified(request);
    expect(await accessibilityOf(request, account)).toBeNull();
    await page.goto('/sign-in');
    await keepOnDevice(page, DEVICE);

    await signInWith(page, account);

    await expect(page).toHaveURL(`${WEB_URL}/onboarding`);
    await expect.poll(() => accessibilityOf(request, account)).toEqual(DEVICE);
    expect(await deviceOf(page)).toEqual({ choices: DEVICE, pending: null });
  });

  test('a later sign-in on another device applies the choices of the account', async ({
    page,
    request,
  }) => {
    const account = await signUpVerified(request);
    await keepAccessibilityOf(request, account, ACCOUNT);
    await page.goto('/sign-in');
    await keepOnDevice(page, DEVICE);

    await signInWith(page, account);

    await expect(page).toHaveURL(`${WEB_URL}/onboarding`);
    const root = page.locator('html');
    await expect(root).toHaveAttribute('data-contrast', 'more');
    await expect(root).toHaveAttribute('data-motion', 'reduce');
    await expect(root).toHaveAttribute('data-theme', 'light');
    expect((await deviceOf(page)).choices).toEqual(ACCOUNT);
    expect(await accessibilityOf(request, account)).toEqual(ACCOUNT);

    // The sheet opens with the choices of the account, and builds the next change on them.
    const sheet = await openSettings(page);
    await expect(optionOf(sheet, 'Contraste', 'Más contraste')).toBeChecked();
    await optionOf(sheet, 'Tamaño del texto', '200 %').check();
    await expect
      .poll(() => accessibilityOf(request, account))
      .toEqual({ ...ACCOUNT, textScale: 2 });
  });

  test('a change with a session reaches the account, and a reload keeps the device as it is', async ({
    page,
    request,
  }) => {
    const account = await signUpVerified(request);
    await keepAccessibilityOf(request, account, ACCOUNT);
    await page.goto('/sign-in');
    await signInWith(page, account);
    await expect(page).toHaveURL(`${WEB_URL}/onboarding`);

    const sheet = await openSettings(page);
    await optionOf(sheet, 'Movimiento', 'Completo').check();

    const changed = { ...ACCOUNT, motion: 'full' };
    await expect.poll(() => accessibilityOf(request, account)).toEqual(changed);

    // Another device changes the account; this one opens again with its session, and keeps its own.
    await keepAccessibilityOf(request, account, SYSTEM);
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-contrast', 'more');
    expect((await deviceOf(page)).choices).toEqual(changed);
  });

  test('a send that fails waits on the device, in silence, and goes when the page opens again', async ({
    page,
    request,
  }) => {
    const account = await signUpVerified(request);
    await keepAccessibilityOf(request, account, ACCOUNT);
    await page.goto('/sign-in');
    await signInWith(page, account);
    await expect(page).toHaveURL(`${WEB_URL}/onboarding`);
    const block = (route: Parameters<Parameters<Page['route']>[1]>[0]) =>
      route.request().method() === 'PATCH' ? route.abort('internetdisconnected') : route.fallback();
    await page.route('**/me', block);

    const sheet = await openSettings(page);
    await optionOf(sheet, 'Tamaño del texto', '150 %').check();

    const chosen = { ...ACCOUNT, textScale: 1.5 };
    await expect.poll(async () => (await deviceOf(page)).pending).not.toBeNull();
    expect((await deviceOf(page)).choices).toEqual(chosen);
    expect(await accessibilityOf(request, account)).toEqual(ACCOUNT);
    // D-ACCSYNCFAIL: no new text on screen.
    await expect(page.getByRole('alert').filter({ hasText: /\S/ })).toHaveCount(0);

    await page.unroute('**/me', block);
    await page.reload();

    await expect.poll(() => accessibilityOf(request, account)).toEqual(chosen);
    await expect.poll(async () => (await deviceOf(page)).pending).toBeNull();
  });

  test('a choice made in one tab applies in the other tabs of the page', async ({ context }) => {
    const first = await context.newPage();
    const second = await context.newPage();
    await first.goto('/');
    await second.goto('/');
    await expect(second.locator('html')).toHaveAttribute('data-theme', 'light');
    const secondSheet = await openSettings(second);

    const sheet = await openSettings(first);
    await optionOf(sheet, 'Tema', 'Oscuro').check();
    await optionOf(sheet, 'Tamaño del texto', '125 %').check();

    await expect(second.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(second.locator('html')).toHaveCSS('font-size', '20px');
    await expect(optionOf(secondSheet, 'Tema', 'Oscuro')).toBeChecked();
    await expect(optionOf(secondSheet, 'Tamaño del texto', '125 %')).toBeChecked();
  });
});
