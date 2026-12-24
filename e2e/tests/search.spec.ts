import { expect, test } from '@playwright/test';

import { signUpVerified } from '../support/accounts';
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
  const count = page.getByRole('heading', { level: 2, name: /recetas?( con|$)/ });
  await expect(count).toHaveText(/recetas?$/);
  await page.getByRole('textbox', { name: 'Buscar por título o ingrediente' }).fill(word);
  await page.keyboard.press('Enter');
  await expect(count).toHaveText(`3 recetas con «${word}»`);

  await page.getByRole('button', { name: 'Filtros' }).click();
  await page.getByRole('checkbox', { name: 'gluten' }).click();
  await page.getByRole('radio', { name: 'Hasta 30 min' }).check();
  await page.getByRole('button', { name: 'Ver recetas' }).click();

  await expect(count).toHaveText(`1 receta con «${word}»`);
  await expect(page.getByRole('button', { name: 'Filtros (2)' })).toBeFocused();
  await expect(page.getByText('estas recetas aún podrían llevar los alérgenos')).toBeVisible();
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
  await expect(count).toHaveText(`1 receta con «${word}»`);

  await page.reload();
  await expect(count).toHaveText(`1 receta con «${word}»`);
  await page.getByRole('button', { name: 'Quitar el filtro: Excluir gluten' }).click();
  await expect(count).toHaveText(`3 recetas con «${word}»`);
  await expect(page.getByRole('button', { name: 'Quitar el filtro: Hasta 30 min' })).toBeFocused();

  for (const id of ids) await owner.unpublish(id);
});
