import { expect, test, type Locator, type Page } from '@playwright/test';

import { openProfileTab, signInWith, signUpOnboarded } from '../support/accounts';
import { WEB_URL } from '../support/environment';
import { PHOTO } from '../support/recipes';

// «Tu imagen» (a1 to a6 of M4, D-AVATAR), against the API and the storage of Compose, with an account made
// for each test. No service worker: these tests are about the screen and what the browser asks for.
test.use({ serviceWorkers: 'block' });

const main = (page: Page) => page.getByRole('main');
const title = (page: Page) => main(page).getByRole('heading', { level: 1 });
const save = (page: Page) => main(page).getByRole('button', { name: 'Guardar' });
const back = (page: Page) => page.getByRole('banner').getByRole('button', { name: 'Volver' });
const done = (page: Page) => main(page).getByText('hemos cambiado tu imagen.');

/** The browser got it: the security policy lets it in, and the link of a photo works. */
const loaded = (image: Locator) =>
  expect.poll(() => image.evaluate((one: HTMLImageElement) => one.naturalWidth)).toBeGreaterThan(0);

async function openImage(page: Page): Promise<void> {
  await main(page).getByRole('link', { name: 'Cambiar tu imagen' }).click();
  await expect(page).toHaveURL(`${WEB_URL}/settings/image`);
  await expect(title(page)).toHaveText('Tu imagen');
  await expect(title(page)).toBeFocused();
}

async function choosePhoto(page: Page, name: string): Promise<void> {
  const chooser = page.waitForEvent('filechooser');
  await main(page).getByRole('button', { name }).click();
  await (await chooser).setFiles({ name: 'yo.png', mimeType: 'image/png', buffer: PHOTO });
  await expect(title(page)).toHaveText('Tu foto');
}

test.describe('Tu imagen', () => {
  test.beforeEach(async ({ page, request }) => {
    const account = await signUpOnboarded(request);
    await page.goto('/sign-in');
    await signInWith(page, account);
    await expect(page).not.toHaveURL(`${WEB_URL}/sign-in`);
    await openProfileTab(page);
    await expect(title(page)).toHaveText(`@${account.alias}`);
  });

  test('changes the initial for a drawing, with the keyboard', async ({ page }) => {
    await openImage(page);
    await expect(main(page).getByRole('radio', { name: 'Tu inicial' })).toBeChecked();
    for (const image of await main(page).locator('label img').all()) await loaded(image);

    // The group is one stop, and its arrows choose.
    await page.keyboard.press('Tab');
    await expect(main(page).getByRole('radio', { name: 'Tu inicial' })).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(main(page).getByRole('radio', { name: 'Tomate' })).toBeChecked();
    await save(page).press('Enter');

    await expect(done(page)).toBeVisible();
    await expect(page).toHaveURL(`${WEB_URL}/settings`);
    await loaded(main(page).locator('img').first());

    // Said once, and kept.
    await page.reload();
    await loaded(main(page).locator('img').first());
    await expect(done(page)).toHaveCount(0);
    await openImage(page);
    await expect(main(page).getByRole('radio', { name: 'Tomate' })).toBeChecked();
  });

  test('sends a photo of their own, and deletes it for the initial', async ({ page }) => {
    await openImage(page);
    await main(page).getByRole('radio', { name: 'Limón' }).check();
    await choosePhoto(page, 'Elegir una foto');
    await loaded(main(page).locator('img'));

    // «Volver» drops it, and what was checked stays.
    await back(page).click();
    await expect(title(page)).toHaveText('Tu imagen');
    await expect(main(page).getByRole('radio', { name: 'Limón' })).toBeChecked();

    await choosePhoto(page, 'Elegir una foto');
    await save(page).click();
    await expect(done(page)).toBeVisible();
    await expect(page).toHaveURL(`${WEB_URL}/settings`);
    await loaded(main(page).locator('img').first());

    await openImage(page);
    await expect(main(page).getByRole('radio', { name: 'Tu foto' })).toBeChecked();
    const warning = main(page).getByText('Si guardas otra imagen, borraremos esta foto.');
    await expect(warning).toHaveCount(0);
    await main(page).getByRole('radio', { name: 'Tu inicial' }).check();
    await expect(warning).toBeVisible();
    await save(page).click();
    await expect(done(page)).toBeVisible();
    await expect(main(page).locator('img')).toHaveCount(0);
  });
});
