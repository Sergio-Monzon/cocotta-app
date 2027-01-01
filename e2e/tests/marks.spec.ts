import { expect, test, type Locator } from '@playwright/test';

import { signInWith, signUpOnboarded } from '../support/accounts';
import { WEB_URL } from '../support/environment';
import { recipesOf } from '../support/recipes';

// Marking a recipe as cooked from its page (S6 of M5), against the API of Compose, with accounts made for
// each test. The rest of its rules are in the tests of the web and of the API.
test.use({ serviceWorkers: 'block' });

test('marks a recipe of someone else as cooked, after signing in for it, and undoes it', async ({
  page,
  request,
}) => {
  const author = await recipesOf(request, await signUpOnboarded(request));
  const id = await author.create({ title: 'Croquetas que se cocinan' });
  await author.publish(id);
  await page.goto(`/recipes/${id}`);
  await page.getByRole('link', { name: 'Marcar como cocinada' }).click();
  await signInWith(page, await signUpOnboarded(request));
  await expect(page).toHaveURL(`${WEB_URL}/recipes/${id}`);

  // The second tap of a double one does nothing.
  const mark = page.getByRole('button', { name: 'Marcar como cocinada' });
  await mark.dblclick();
  const message = page.getByRole('group', { name: '¡Hecho! Marcada como cocinada' });
  await expect(message).toBeFocused();
  // The whole card is over the tab bar (WCAG 2.4.11), and what was under its place has not moved.
  const bottom = (one: Locator) =>
    one.evaluate((element) => element.getBoundingClientRect().bottom);
  const bar = page.getByRole('navigation', { name: 'Principal' });
  await expect
    .poll(
      async () => (await bottom(message.locator('../..'))) - ((await bar.boundingBox())?.y ?? NaN),
    )
    .toBeLessThanOrEqual(0);

  // «Deshacer» brings the button back. It answers once the card has settled.
  const undo = page.getByRole('button', { name: 'Deshacer la marca de cocinada' });
  await expect(async () => {
    await undo.click();
    await expect(mark).toBeFocused({ timeout: 1000 });
  }).toPass();
  await expect(page.getByText('hemos quitado la marca.')).toBeVisible();

  // Marked again, it still is when the person comes back that day.
  await expect(async () => {
    await mark.click();
    await expect(message).toBeFocused({ timeout: 1000 });
  }).toPass();
  await page.reload();
  await expect(page.getByText('Marcada hoy como cocinada')).toBeVisible();
  await expect(mark).toHaveCount(0);
  await page
    .getByRole('button', { name: 'Quitar la marca de hoy de Croquetas que se cocinan' })
    .click();
  await expect(mark).toBeFocused();
  await page.reload();
  await expect(mark).toBeVisible();
  await author.unpublish(id);
});
