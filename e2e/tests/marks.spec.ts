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

// The complete celebration (S8 of M5), where the person ends the recipe.
test('marks a recipe at the end of its steps, undoes it, and says it on its page', async ({
  page,
  request,
}) => {
  const author = await recipesOf(request, await signUpOnboarded(request));
  const id = await author.create({ title: 'Croquetas hasta el final', steps: ['Fríe.'] });
  await author.publish(id);
  await page.goto(`/recipes/${id}/cook/done`);
  await page.getByRole('link', { name: 'Marcar como cocinada' }).click();
  await signInWith(page, await signUpOnboarded(request));
  await expect(page).toHaveURL(`${WEB_URL}/recipes/${id}/cook/done`);
  const title = page.getByRole('heading', { level: 1 });
  const mark = page.getByRole('button', { name: 'Marcar como cocinada' });
  const leave = page.getByRole('button', { name: 'Volver a la receta' });
  await expect(mark).toBeVisible();

  // «Volver a la receta» is where «Terminar» was, and the second tap of a double one does nothing.
  await page.getByRole('button', { name: 'Atrás, al último paso' }).click();
  await page.getByRole('button', { name: 'Terminar' }).dblclick();
  await expect(title).toHaveText('Has terminado');
  const place = await title.evaluate((element) => element.getBoundingClientRect().y);

  /** Once the buttons answer, which ignore the second tap of a double one. */
  const press = (button: Locator, then: () => Promise<void>) =>
    expect(async () => {
      await button.click({ timeout: 1000 });
      await then();
    }).toPass();
  const celebrated = async () => {
    await expect(title).toHaveText('¡Hecho!', { timeout: 1000 });
  };
  await press(mark, celebrated);
  await expect(title).toBeFocused();
  await expect(title).toHaveAccessibleDescription('Croquetas hasta el final Marcada como cocinada');
  // Nothing moves under the cocotte.
  expect(await title.evaluate((element) => element.getBoundingClientRect().y)).toBe(place);

  await press(page.getByRole('button', { name: 'Deshacer la marca de cocinada' }), async () => {
    await expect(mark).toBeFocused({ timeout: 1000 });
  });
  await expect(mark).toHaveAccessibleDescription('Info: hemos quitado la marca.');
  await press(mark, celebrated);

  // Ended again that day, it is not celebrated again.
  await page.goBack();
  await page.getByRole('button', { name: 'Terminar' }).click();
  await expect(page.getByText('Esta receta ya se ha marcado hoy como cocinada.')).toBeVisible();
  await press(leave, async () => {
    await expect(title).toHaveText('Croquetas hasta el final', { timeout: 1000 });
  });
  await expect(page.getByText('Marcada hoy como cocinada')).toBeVisible();
  await author.unpublish(id);
});

// L21 of M5: lying down with large text, the error goes in a window over the foot of the page.
test('says why it could not mark a recipe in a window, and tries again from it', async ({
  page,
  request,
}) => {
  const author = await recipesOf(request, await signUpOnboarded(request));
  const id = await author.create({ title: 'Croquetas sin conexión', steps: ['Fríe.'] });
  await author.publish(id);
  await page.goto(`/recipes/${id}/cook/done`);
  await page.getByRole('link', { name: 'Marcar como cocinada' }).click();
  await signInWith(page, await signUpOnboarded(request));
  const mark = page.getByRole('button', { name: 'Marcar como cocinada' });
  await expect(mark).toBeVisible();
  // Where «Cerrar» is over «Volver a la receta».
  await page.setViewportSize({ width: 667, height: 375 });
  await page.evaluate(() => {
    (
      window as {
        cocottaAccessibility?: { save(choices: Record<string, string | number>): unknown };
      }
    ).cocottaAccessibility?.save({
      theme: 'system',
      contrast: 'system',
      motion: 'system',
      textScale: 2,
    });
  });
  let tries = 0;
  await page.route(`**/recipes/${id}/marks`, async (route) => {
    if (route.request().method() !== 'POST') return route.fallback();
    tries += 1;
    return tries <= 4 ? route.abort() : route.fallback();
  });

  const dialog = page.getByRole('alertdialog', {
    name: 'Error: sin conexión. Vuelve a intentarlo cuando tengas conexión.',
  });
  const close = dialog.getByRole('button', { name: 'Cerrar' });
  const again = dialog.getByRole('button', { name: 'Reintentar' });
  const settled = () => page.waitForTimeout(600);
  await settled();
  await mark.click();
  await expect(dialog).toBeVisible();
  await expect(close).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(mark).toBeFocused();

  // The second tap on «Cerrar» would leave, as «Volver a la receta» is under it.
  await settled();
  await page.keyboard.press('Enter');
  await expect(dialog).toBeVisible();
  await settled();
  await close.dblclick();
  await expect(dialog).toBeHidden();
  await settled();
  await expect(page).toHaveURL(`${WEB_URL}/recipes/${id}/cook/done`);

  await mark.click();
  await expect(dialog).toBeVisible();
  await settled();
  await again.click();
  await expect.poll(() => tries).toBe(4);
  await expect(dialog.getByRole('alert')).toContainText('sin conexión');
  await expect(again).toBeFocused();
  await again.click();
  const title = page.getByRole('heading', { level: 1, name: '¡Hecho!' });
  await expect(title).toBeFocused();
  await expect(dialog).toHaveCount(0);
  await author.unpublish(id);
});
