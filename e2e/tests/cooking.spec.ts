import { expect, test, type Locator } from '@playwright/test';

import { signUpVerified } from '../support/accounts';
import { WEB_URL } from '../support/environment';
import { recipesOf } from '../support/recipes';

// «Cocinar ahora» (S3 and S8 of M5), without a session, on a recipe that the API of Compose has. The rest of
// its rules are in the tests of the web; here, what only a browser has: its history, the size of the text
// and what stays in sight.
test.use({ serviceWorkers: 'block' });

const LONG = Array.from({ length: 12 }, () => 'Remueve sin parar.').join('\n\n');

async function top(locator: Locator): Promise<number> {
  return (await locator.boundingBox())?.y ?? NaN;
}

test('goes through the steps with the keyboard, and leaves nothing of them behind', async ({
  page,
  request,
}) => {
  const owner = await recipesOf(request, await signUpVerified(request));
  const id = await owner.create({ title: 'Croquetas paso a paso', steps: ['Derrite.', LONG] });
  await owner.publish(id);
  const title = page.getByRole('heading', { level: 1 });
  await page.goto(`/recipes/${id}`);

  await page.getByRole('link', { name: 'Cocinar ahora' }).click();
  await expect(title).toHaveText('Paso 1 de 2');
  await expect(title).toBeFocused();
  await expect(title).toHaveAccessibleDescription('Derrite.');

  // The step is longer than the window, and what moves it forward stays in sight.
  await page.getByRole('button', { name: 'Siguiente' }).press('Enter');
  await expect(title).toHaveText('Paso 2 de 2');
  const end = page.getByRole('button', { name: 'Terminar' });
  await expect(end).toBeFocused();
  await expect(end).toBeInViewport({ ratio: 1 });
  // A line over the buttons says that there is more under them, until the end is reached.
  const foot = page.locator('[data-more]');
  await expect(foot).toHaveAttribute('data-more', 'true');
  await page.keyboard.press('End');
  await expect(foot).toHaveAttribute('data-more', 'false');
  await page.reload();
  await expect(title).toHaveText('Paso 2 de 2');

  await end.press('Enter');
  await expect(title).toHaveText('Has terminado');
  await expect(title).toBeFocused();
  await expect(page).toHaveTitle('Has terminado: Croquetas paso a paso · Cocotta');
  await page.goBack();
  await expect(title).toHaveText('Paso 2 de 2');
  await page.goForward();

  // It answers once the second tap of a double one is over.
  await expect(async () => {
    await page.getByRole('button', { name: 'Volver a la receta' }).click();
    await expect(title).toHaveText('Croquetas paso a paso', { timeout: 1000 });
  }).toPass();
  await expect(page).toHaveURL(`${WEB_URL}/recipes/${id}`);
  await owner.unpublish(id);
});

// WCAG 1.4.4 and 1.4.10, and the compact mode of G2 § 12.
test('fits in a narrow phone with the text at 200 %', async ({ page, request }) => {
  const owner = await recipesOf(request, await signUpVerified(request));
  const id = await owner.create({ steps: ['Derrite la mantequilla.', LONG, 'Sirve.'] });
  await owner.publish(id);
  await page.setViewportSize({ width: 320, height: 568 });
  await page.addInitScript(() => {
    localStorage.setItem(
      'cocotta.acc1',
      JSON.stringify({ v: 1, theme: 'system', contrast: 'system', motion: 'system', textScale: 2 }),
    );
  });
  await page.goto(`/recipes/${id}/cook`);
  await expect(page.locator('html')).toHaveAttribute('data-text-scale', 'compact');
  const next = page.getByRole('button', { name: 'Siguiente' });
  await next.click();
  const back = page.getByRole('button', { name: 'Atrás' });

  // One row, one beside the other.
  const [left, right] = [await back.boundingBox(), await next.boundingBox()];
  expect((left?.x ?? NaN) + (left?.width ?? NaN)).toBeLessThanOrEqual(right?.x ?? NaN);
  expect(await top(back)).toBeCloseTo(await top(next), -1);
  const overflow = () =>
    page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(await overflow()).toBeLessThanOrEqual(0);

  // Each step starts from its top.
  await page.evaluate(() => {
    window.scrollTo(0, 300);
  });
  await next.click();
  await expect(page.getByText('Sirve.', { exact: true })).toBeInViewport({ ratio: 1 });
  await page.getByRole('button', { name: 'Terminar' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Has terminado');
  expect(await overflow()).toBeLessThanOrEqual(0);
  await owner.unpublish(id);
});

// ADR-0020 § 4 and S3 of M5: whoever is cooking keeps their steps, and the screen does not go off.
test('goes on with its steps when its author hides the recipe, with the screen on', async ({
  page,
  request,
}) => {
  const owner = await recipesOf(request, await signUpVerified(request));
  const id = await owner.create({ steps: ['Derrite.', 'Remueve.'] });
  await owner.publish(id);
  // A phone gives it without asking, and the headless Chromium of Playwright refuses it.
  await page.context().grantPermissions(['screen-wake-lock']);
  await page.addInitScript(() => {
    const locks: WakeLockSentinel[] = [];
    const ask = navigator.wakeLock.request.bind(navigator.wakeLock);
    navigator.wakeLock.request = async (type) => {
      const lock = await ask(type);
      locks.push(lock);
      return lock;
    };
    Object.assign(window, { screenIsOn: () => locks.some(({ released }) => !released) });
  });
  const screenIsOn = () =>
    page.evaluate(() => (window as unknown as { screenIsOn: () => boolean }).screenIsOn());
  const title = page.getByRole('heading', { level: 1 });
  await page.goto(`/recipes/${id}`);
  await page.getByRole('link', { name: 'Cocinar ahora' }).click();
  await expect(title).toHaveText('Paso 1 de 2');
  await expect.poll(screenIsOn).toBe(true);

  await owner.unpublish(id);
  await page.reload();

  await expect(title).toHaveText('Paso 1 de 2');
  await expect.poll(screenIsOn).toBe(true);
  await page.getByRole('button', { name: 'Siguiente' }).click();
  await expect(page.getByText('Remueve.', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Salir' }).click();
  await expect(title).toHaveText('Receta no disponible');
  await expect.poll(screenIsOn).toBe(false);
});
