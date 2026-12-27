import { expect, test } from '@playwright/test';

import { signInWith, signUpOnboarded, signUpVerified } from '../support/accounts';
import { WEB_URL } from '../support/environment';
import { recipesOf } from '../support/recipes';

// Searching the public recipes (b1 to b8 of M4, MKT-2), against the API of Compose.
test('finds what it asks for, leaves out an allergen, and comes back as it was', async ({
  page,
  request,
}) => {
  const owner = await recipesOf(request, await signUpVerified(request));
  // A word of its own, so that what else is published changes nothing.
  const word = `calabaza${String(Date.now())}`;
  const ids: string[] = [];
  const publish = async (title: string, ingredient?: string) => {
    const line = { name: ingredient, quantity: 1, unit: 'unit', note: '', addedAllergens: [] };
    const id = await owner.create({
      title: `${title} ${word}`,
      totalMinutes: 25,
      activeMinutes: 25,
      ...(ingredient === undefined ? {} : { ingredients: [line] }),
    });
    ids.push(id);
    await owner.publish(id, ingredient);
  };
  await publish('Crema', 'Arroz');
  await publish('Tarta', 'Harina de trigo');
  // With an ingredient that Cocotta does not know, which could have anything (S5).
  await publish('Pan');

  await page.goto('/search');
  const count = page.getByRole('heading', { level: 2, name: /recetas?$|resultados? para/ });
  await expect(count).toHaveText(/recetas?$/);
  await page.getByRole('textbox', { name: 'Buscar por título o ingrediente' }).fill(word);
  await page.keyboard.press('Enter');
  await expect(count).toHaveText(`3 resultados para «${word}»`);

  await page.getByRole('button', { name: 'Filtros' }).click();
  await page.getByRole('checkbox', { name: 'gluten' }).click();
  await page.getByRole('radio', { name: 'Hasta 30 min' }).check();
  await page.getByRole('button', { name: 'Ver recetas' }).click();

  await expect(count).toHaveText(`1 resultado para «${word}»`);
  await expect(page.getByRole('button', { name: 'Filtros (2)' })).toBeFocused();
  const card = page.getByRole('link', { name: `Crema ${word}` });
  await expect(card).toBeVisible();
  // Nothing of it is in the address (ADR-0018 § 8).
  await expect(page).toHaveURL(`${WEB_URL}/search`);

  await card.click();
  await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toHaveText(
    `Crema ${word}`,
  );
  await page.getByRole('button', { name: 'Volver' }).click();
  await expect(card).toBeFocused();
  await expect(count).toHaveText(`1 resultado para «${word}»`);

  await page.reload();
  await expect(count).toHaveText(`1 resultado para «${word}»`);
  await page.getByRole('button', { name: 'Quitar el filtro: Excluir gluten' }).click();
  await expect(count).toHaveText(`3 resultados para «${word}»`);
  await expect(page.getByRole('button', { name: 'Quitar el filtro: Hasta 30 min' })).toBeFocused();

  for (const id of ids) await owner.unpublish(id);
});

// What someone leaves out can say something about their health, and the entries of the history stay in
// the tab when they sign out (ADR-0012).
test('shows nothing of a search to who comes next in the same tab', async ({ page, request }) => {
  const account = await signUpOnboarded(request);
  await page.goto('/sign-in');
  await signInWith(page, account);
  await expect(page).not.toHaveURL(`${WEB_URL}/sign-in`);
  const tabs = page.getByRole('navigation', { name: 'Principal' });
  await tabs.getByRole('link', { name: 'Buscar' }).click();
  await page.getByRole('button', { name: 'Filtros' }).click();
  await page.getByRole('checkbox', { name: 'gluten' }).click();
  await page.getByRole('button', { name: 'Ver recetas' }).click();
  const chip = page.getByRole('button', { name: 'Quitar el filtro: Excluir gluten' });
  await expect(chip).toBeVisible();
  // It is still theirs after they load the page again, once the page knows who is there.
  await page.reload();
  await expect(chip).toBeVisible();

  await tabs.getByRole('link', { name: 'Perfil' }).click();
  await page.getByRole('main').getByRole('button', { name: 'Cerrar sesión' }).click();
  await expect(page).toHaveURL(`${WEB_URL}/sign-in`);
  await page.goBack();

  await expect(page).toHaveURL(`${WEB_URL}/search`);
  await expect(page.getByRole('button', { name: 'Filtros', exact: true })).toBeVisible();
  await expect(chip).toHaveCount(0);
});
