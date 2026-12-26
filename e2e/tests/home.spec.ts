import { expect, test } from '@playwright/test';

import { signInWith, signUpVerified } from '../support/accounts';
import { API_URL, HEALTH_URL, WEB_URL, whileServiceIsStopped } from '../support/environment';
import { answeredHome, HOME_FAILURE, PUBLIC_RECIPES_URL } from '../support/home';
import { recipesOf } from '../support/recipes';

// The home page, Explorar, with its two tabs (D-EXPLORETABS), against the API of Compose.
test.describe('the home page', () => {
  test('shows to anyone what was published, and opens it and the whole list', async ({
    page,
    request,
  }) => {
    const owner = await recipesOf(request, await signUpVerified(request));
    const title = `Gazpacho de la huerta ${String(Date.now())}`;
    const id = await owner.create({ title, activeMinutes: 15, totalMinutes: 15 });
    await owner.setPhoto(id);
    await owner.publish(id);
    // A request that CORS refuses never counts as a response, so this also fails in that case.
    const answer = page.waitForResponse(PUBLIC_RECIPES_URL, { timeout: 30_000 });

    await page.goto('/');

    expect((await answer).status()).toBe(200);
    const latest = page.getByRole('region', { name: 'Recetas' });
    // The author is over the photo, and is heard after the title.
    const card = latest.getByRole('link', {
      name: new RegExp(`^${title} @\\S+ 15 min Dificultad: Difícil Contiene: leche`),
    });
    await expect(card).toBeVisible();

    // Coming back leaves the person on the recipe that they opened, also before its screen has loaded.
    for (const waits of [false, true]) {
      await card.click();
      await expect(page).toHaveURL(`${WEB_URL}/recipes/${id}`);
      if (waits) {
        await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toHaveText(title);
      }
      await page.getByRole('button', { name: 'Volver' }).click();
      await expect(page).toHaveURL(`${WEB_URL}/`);
      await expect(card).toBeFocused();
      await expect(card).toBeInViewport();
    }

    await page.goto('/explore/quick');
    await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toHaveText(
      'Recetas rápidas',
    );
    await expect(page.getByRole('link', { name: title })).toBeVisible();

    await owner.unpublish(id);
    await page.reload();
    await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toHaveText(
      'Recetas rápidas',
    );
    await expect(page.getByText('cargando recetas')).toHaveCount(0);
    await expect(page.getByRole('link', { name: title })).toHaveCount(0);
  });

  test('has the public collections in another tab, and goes back from it to the recipes', async ({
    page,
    request,
  }) => {
    const owner = await recipesOf(request, await signUpVerified(request));
    const recipe = await owner.create({ title: 'Pan de cada día' });
    await owner.setPhoto(recipe);
    await owner.publish(recipe);
    const name = `Para el horno ${String(Date.now())}`;
    const collection = await owner.collect({ name, recipe });

    await page.goto('/search');
    await page.getByRole('link', { name: 'Explorar' }).click();
    const tabs = page.getByRole('navigation', { name: 'Explorar' });
    await tabs.getByRole('link', { name: 'Colecciones' }).click();
    await expect(page).toHaveURL(`${WEB_URL}/explore/collections`);
    await expect(page).toHaveTitle('Colecciones · Cocotta');
    const row = page.getByRole('link', { name: new RegExp(`^${name} @\\S+ 1 receta$`) });
    // D-COLLECTIONPHOTO: the photo of its recipe, which arrives, and not the plates of one without it.
    const photo = row.locator('img');
    await photo.scrollIntoViewIfNeeded();
    await expect(photo).not.toHaveAttribute('src', /plate-stack/);
    await expect
      .poll(() => photo.evaluate((image: HTMLImageElement) => image.naturalWidth))
      .toBeGreaterThan(0);
    await row.click();
    await expect(page).toHaveURL(`${WEB_URL}/collections/${collection}`);
    await expect(page.getByRole('link', { name: /^Pan de cada día/ })).toBeVisible();

    await page.goBack();
    await expect(row).toBeFocused();
    await page.goBack();
    await expect(page).toHaveURL(`${WEB_URL}/`);
    await expect(tabs.getByRole('link', { name: 'Recetas' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    await page.goBack();
    await expect(page).toHaveURL(`${WEB_URL}/search`);

    // Without its only public recipe, nobody else sees it.
    await owner.unpublish(recipe);
    await page.goto(`/collections/${collection}`);
    await expect(page.getByRole('main').getByRole('heading', { level: 1 })).not.toHaveText(name);
  });

  test('offers what is quick to whoever cooks every day', async ({ page, request }) => {
    const account = await signUpVerified(request);
    const owner = await recipesOf(request, account);
    const ids = [
      await owner.create({ title: 'Ensalada rápida', activeMinutes: 10, totalMinutes: 10 }),
      await owner.create({ title: 'Guiso lento' }),
    ];
    for (const id of ids) await owner.publish(id);

    await page.goto('/sign-in');
    await signInWith(page, account);
    await page.getByRole('radio', { name: 'Cocino a diario o de forma profesional' }).click();
    await page.getByRole('main').getByRole('button', { name: 'Continuar' }).click();

    await expect(page).toHaveURL(`${WEB_URL}/`);
    const link = page.getByRole('main').getByRole('link', { name: 'Recetas rápidas' });
    await link.click();
    await expect(page).toHaveURL(`${WEB_URL}/explore/quick`);
    await expect(page.getByRole('link', { name: /^Ensalada rápida/ })).toBeVisible();
    await expect(page.getByRole('link', { name: /^Guiso lento/ })).toHaveCount(0);

    for (const id of ids) await owner.unpublish(id);
  });

  test('shows the failure when the API is not running', async ({ page }) => {
    await whileServiceIsStopped('api', async () => {
      // The real condition, not a simulated one: nothing answers at the API's address.
      await expect(fetch(HEALTH_URL, { signal: AbortSignal.timeout(10_000) })).rejects.toThrow();

      await page.goto('/');

      await expect(page.getByRole('alert')).toContainText(HOME_FAILURE, { timeout: 30_000 });
      await expect(answeredHome(page)).toHaveCount(0);
    });
    // And it comes back with «Reintentar».
    await expect.poll(async () => (await fetch(`${API_URL}/public/recipes`)).status).toBe(200);
    await page.getByRole('button', { name: 'Reintentar' }).click();
    await expect(answeredHome(page).first()).toBeVisible();
  });
});
