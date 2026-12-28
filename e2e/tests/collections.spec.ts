import { expect, test, type Locator, type Page } from '@playwright/test';

import { signInWith, signUpOnboarded, type TestAccount } from '../support/accounts';
import { WEB_URL } from '../support/environment';
import { recipesOf } from '../support/recipes';

// The collections of whoever is signed in (c1 to c9 of M4), against the API of Compose, with accounts
// made for each test.
test.use({ serviceWorkers: 'block' });

async function signIn(page: Page, account: TestAccount): Promise<void> {
  await page.goto('/sign-in');
  await signInWith(page, account);
  await expect(page).not.toHaveURL(`${WEB_URL}/sign-in`);
}

const title = (page: Page) => page.getByRole('main').getByRole('heading', { level: 1 });

test('keeps a recipe of someone else in a first collection, and takes it out', async ({
  page,
  request,
}) => {
  const author = await recipesOf(request, await signUpOnboarded(request));
  const id = await author.create({ title: 'Pisto de la colección' });
  await author.publish(id);
  await signIn(page, await signUpOnboarded(request));

  await page.goto(`/recipes/${id}`);
  const keep = page.getByRole('button', { name: 'Guardar en una colección' });
  await keep.click();
  const sheet = page.getByRole('dialog');
  await expect(sheet.getByRole('heading', { level: 2 })).toBeFocused();
  await sheet.getByLabel('Nombre').fill('Cenas rápidas');
  await sheet.getByRole('button', { name: 'Crear y guardar' }).click();

  await expect(sheet).toHaveCount(0);
  await expect(page.getByText('guardada en «Cenas rápidas».')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Guardada en 1 colección' })).toBeFocused();

  await page.getByRole('link', { name: 'Recetario' }).click();
  const row = page.getByRole('link', { name: /Cenas rápidas/ });
  await expect(row).toContainText('1 receta');
  await expect(row).toContainText('Privada');
  await row.click();
  await expect(title(page)).toHaveText('Cenas rápidas');
  await expect(title(page)).toBeFocused();

  // «Volver» comes back to the row that opened the recipe.
  const recipe = page.getByRole('link', { name: 'Pisto de la colección' });
  await recipe.click();
  await expect(title(page)).toHaveText('Pisto de la colección');
  await page.goBack();
  await expect(recipe).toBeFocused();

  await page.getByRole('button', { name: 'Quitar «Pisto de la colección»' }).click();
  await expect(page.getByText('has quitado «Pisto de la colección».')).toBeVisible();
  const undo = page.getByRole('button', { name: /^Deshacer/ });
  await expect(undo).toBeFocused();
  // Seen under what was done, as it is heard.
  const topOf = (one: Locator) => one.evaluate((element) => element.getBoundingClientRect().top);
  expect(await topOf(undo)).toBeGreaterThan(await topOf(page.getByText('has quitado «Pisto')));
  await undo.click();
  await expect(recipe).toBeVisible();

  await page.getByRole('button', { name: 'Quitar «Pisto de la colección»' }).click();
  await expect(undo).toBeFocused();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'No hay recetas aquí' })).toBeVisible();
});

test('stops showing a recipe that its author made private, and says no more', async ({
  page,
  request,
}) => {
  const author = await recipesOf(request, await signUpOnboarded(request));
  const id = await author.create({ title: 'Caldereta que se esconde' });
  await author.publish(id);
  await signIn(page, await signUpOnboarded(request));
  await page.goto(`/recipes/${id}`);
  await page.getByRole('button', { name: 'Guardar en una colección' }).click();
  await page.getByRole('dialog').getByLabel('Nombre').fill('Pescado');
  await page.getByRole('dialog').getByRole('button', { name: 'Crear y guardar' }).click();
  await expect(page.getByText('guardada en «Pescado».')).toBeVisible();

  await author.unpublish(id);
  await page.goto('/cookbook');
  await page.getByRole('link', { name: /Pescado/ }).click();

  await expect(page.getByText('Receta no disponible', { exact: true })).toBeVisible();
  await expect(page.getByText('Caldereta que se esconde')).toHaveCount(0);
  await page.getByRole('button', { name: 'Quitar la receta no disponible' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Quitar' }).click();
  await expect(page.getByText('has quitado la receta no disponible.')).toBeVisible();
  await expect(page.getByRole('main').getByRole('listitem')).toBeFocused();
});

test('creates a collection, changes it and deletes it', async ({ page, request }) => {
  await signIn(page, await signUpOnboarded(request));
  await page.goto('/cookbook');
  await page.getByRole('link', { name: 'Nueva colección' }).click();
  await expect(title(page)).toHaveText('Nueva colección');
  await page.getByLabel('Nombre').fill('Para el horno');
  await page.getByRole('button', { name: 'Crear la colección' }).click();
  await expect(title(page)).toHaveText('Para el horno');

  await page.getByRole('link', { name: 'Editar la colección' }).click();
  await page.getByLabel('Descripción').fill('Con el horno ya caliente.');
  await page.getByRole('radio', { name: 'Pública' }).check();
  await page.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(page.getByText('colección guardada.')).toBeVisible();
  await expect(page.getByText('Con el horno ya caliente.')).toBeVisible();
  await expect(page.getByRole('main').getByText('Pública', { exact: true })).toBeVisible();

  // Neither form is left behind.
  await page.goBack();
  await expect(title(page)).toHaveText('Tu recetario');

  await page.getByRole('link', { name: /Para el horno/ }).click();
  await page.getByRole('link', { name: 'Editar la colección' }).click();
  await page.getByRole('button', { name: 'Borrar la colección' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Borrar la colección' }).click();
  await expect(title(page)).toHaveText('Tu recetario');
  await expect(page.getByRole('link', { name: /Para el horno/ })).toHaveCount(0);
  await expect(page.getByText('hemos borrado «Para el horno»')).toBeVisible();
});

// T7i: with the keyboard, from the form to what everyone sees.
test('chooses the recipe that represents a public collection', async ({ page, request }) => {
  const account = await signUpOnboarded(request);
  const author = await recipesOf(request, account);
  const recipes = [];
  for (const name of ['Bizcocho de yogur', 'Empanada de atún']) {
    const recipe = await author.create({ title: name });
    await author.setPhoto(recipe);
    await author.publish(recipe);
    recipes.push(recipe);
  }
  const [first = '', second = ''] = recipes;
  const name = `Para hornear ${String(Date.now())}`;
  const collection = await author.collect({ name, recipe: first });
  await author.keep(second, collection);
  // The link of a photo is signed again in each answer: its path is what stays.
  const pathOf = async (photo: Locator) =>
    new URL((await photo.getAttribute('src')) ?? '', WEB_URL).pathname;

  await signIn(page, account);
  await page.goto(`/collections/${collection}/edit`);
  const change = page.getByRole('button', { name: 'Cambiar la foto' });
  await expect(change).toHaveAccessibleDescription('Bizcocho de yogur');
  await change.press('Enter');
  const sheet = page.getByRole('dialog');
  const chosen = sheet.getByRole('button', { name: 'Bizcocho de yogur' });
  await expect(chosen).toBeFocused();
  await expect(chosen).toHaveAttribute('aria-current', 'true');
  await page.keyboard.press('Tab');
  const other = sheet.getByRole('button', { name: 'Empanada de atún' });
  await expect(other).toBeFocused();
  const photo = await pathOf(other.locator('img'));
  await page.keyboard.press('Enter');

  await expect(sheet).toHaveCount(0);
  await expect(change).toBeFocused();
  await expect(change).toHaveAccessibleDescription('Empanada de atún');
  await page.getByRole('button', { name: 'Guardar cambios' }).click();
  await expect(page.getByText('colección guardada.')).toBeVisible();

  await page.goto('/explore/collections');
  const row = page.getByRole('link', { name: new RegExp(`^${name}`) });
  expect(await pathOf(row.locator('img'))).toBe(photo);
});

// c10 to c12: one address for everyone, and only what anyone can see.
test('shares a public collection, until it is private again', async ({
  page,
  request,
  browser,
}) => {
  const account = await signUpOnboarded(request);
  const author = await recipesOf(request, account);
  const shown = await author.create({ title: 'Empanada que se ve' });
  await author.publish(shown);
  const hidden = await author.create({ title: 'Empanada que no se ve' });
  await signIn(page, account);
  for (const [id, fill] of [
    [shown, true],
    [hidden, false],
  ] as const) {
    await page.goto(`/recipes/${id}`);
    await page.getByRole('button', { name: 'Guardar en una colección' }).click();
    const sheet = page.getByRole('dialog');
    if (fill) {
      await sheet.getByLabel('Nombre').fill('Para el horno');
      await sheet.getByRole('button', { name: 'Crear y guardar' }).click();
    } else {
      await sheet.getByRole('checkbox', { name: /Para el horno/ }).check();
      await sheet.getByRole('button', { name: 'Guardar cambios' }).click();
    }
    await expect(page.getByText('guardada en «Para el horno».')).toBeVisible();
  }
  await page.goto('/cookbook');
  await page.getByRole('link', { name: /Para el horno/ }).click();
  await expect(title(page)).toHaveText('Para el horno');
  const address = page.url();

  const visitor = await (await browser.newContext({ serviceWorkers: 'block' })).newPage();
  await visitor.goto(address);
  await expect(title(visitor)).toHaveText('Colección no disponible');
  const signInLink = visitor.getByRole('main').getByRole('link', { name: 'Iniciar sesión' });
  await expect(signInLink).toBeVisible();

  const publishAs = async (name: 'Pública' | 'Privada') => {
    await page.goto(address);
    await page.getByRole('link', { name: 'Editar la colección' }).click();
    await page.getByRole('radio', { name }).check();
    await page.getByRole('button', { name: 'Guardar cambios' }).click();
    await expect(page.getByText('colección guardada.')).toBeVisible();
  };
  await publishAs('Pública');

  await visitor.goto(`/@${account.alias}`);
  // Its two tabs are one entry of the history (D-PROFILETABS).
  const entries = await visitor.evaluate(() => window.history.length);
  const tab = visitor.getByRole('link', { name: 'Colecciones (1)' });
  await tab.click();
  await expect(tab).toHaveAttribute('aria-current', 'page');
  await expect(visitor.getByRole('region', { name: 'Colecciones (1)' })).toBeFocused();
  await expect(visitor).toHaveURL(`/@${account.alias}/collections`);
  await expect(visitor).toHaveTitle(`Colecciones de @${account.alias} · Cocotta`);
  expect(await visitor.evaluate(() => window.history.length)).toBe(entries);
  const row = visitor.getByRole('link', { name: /Para el horno/ });
  await expect(row).toContainText('1 receta');
  await row.click();
  await expect(title(visitor)).toBeFocused();
  await expect(visitor).toHaveURL(address);
  await expect(visitor.getByRole('link', { name: /Empanada que se ve/ })).toBeVisible();
  await expect(visitor.getByText('Empanada que no se ve')).toHaveCount(0);
  await visitor.getByRole('button', { name: 'Volver' }).click();
  await expect(row).toBeFocused();
  await expect(tab).toHaveAttribute('aria-current', 'page');

  // Someone else who is signed in sees the same one, and nothing to change it with.
  await signIn(visitor, await signUpOnboarded(request));
  await visitor.goto(address);
  await expect(title(visitor)).toHaveText('Para el horno');
  await expect(visitor.getByRole('link', { name: 'Editar la colección' })).toHaveCount(0);

  await publishAs('Privada');
  await visitor.reload();
  await expect(title(visitor)).toHaveText('Colección no disponible');
  await expect(signInLink).toHaveCount(0);
  await visitor.context().close();
});

test('signs in from a collection that is not available, and comes back to it', async ({
  page,
  request,
}) => {
  const account = await signUpOnboarded(request);
  await signIn(page, account);
  await page.goto('/collections/new');
  await page.getByLabel('Nombre').fill('Solo mía');
  await page.getByRole('button', { name: 'Crear la colección' }).click();
  await expect(title(page)).toHaveText('Solo mía');
  const address = page.url();
  await page.context().clearCookies();
  await page.evaluate(async () => {
    for (const { name } of await indexedDB.databases()) if (name) indexedDB.deleteDatabase(name);
    localStorage.clear();
  });

  await page.goto(address);
  await page.getByRole('main').getByRole('link', { name: 'Iniciar sesión' }).click();
  await expect(
    page.getByText('Al entrar, comprobaremos si puedes ver la colección.'),
  ).toBeVisible();
  await signInWith(page, account);
  await expect(page).toHaveURL(address);
  await expect(title(page)).toHaveText('Solo mía');
});
