import { expect, test, type Page } from '@playwright/test';

import { signInWith, signUpOnboarded, signUpVerified, type TestAccount } from '../support/accounts';
import { WEB_URL } from '../support/environment';
import { PHOTO, recipesOf } from '../support/recipes';

// «Mis recetas», the page of a recipe, writing it, publishing it and deleting it (G2 § 16), against the API, the storage and the
// Auth emulator of Compose, with accounts made for each test.
test.use({ serviceWorkers: 'block' });

async function signIn(page: Page, account: TestAccount): Promise<void> {
  await page.goto('/sign-in');
  await signInWith(page, account);
  await expect(page).not.toHaveURL(`${WEB_URL}/sign-in`);
}

const title = (page: Page) => page.getByRole('main').getByRole('heading', { level: 1 });

test.describe('the recipes of an account', () => {
  test('opens from home with none', async ({ page, request }) => {
    await signIn(page, await signUpVerified(request));
    await page.goto('/');

    await page.getByRole('link', { name: 'Recetario' }).click();
    await expect(title(page)).toHaveText('Tu recetario');
    await page.getByRole('link', { name: /^Mis recetas/ }).click();

    await expect(title(page)).toHaveText('Mis recetas');
    await expect(title(page)).toBeFocused();
    await expect(page.getByText('Todavía no has guardado ninguna.')).toBeVisible();
  });

  // T7e: «Volver» finds the list as it was, also past the first page.
  test('brings the next page, and comes back to the recipe that was opened', async ({
    page,
    request,
  }) => {
    const account = await signUpVerified(request);
    const api = await recipesOf(request, account);
    await api.create({ title: 'La más antigua' });
    for (let index = 0; index < 20; index += 1) await api.create();
    await signIn(page, account);
    await page.goto('/recipes');

    const rows = page.getByRole('main').getByRole('listitem');
    await expect(rows).toHaveCount(20);
    await page.getByRole('button', { name: 'Ver más' }).click();
    const oldest = page.getByRole('link', { name: /^La más antigua/ });
    await expect(oldest).toBeFocused();
    await expect(page.getByRole('button', { name: 'Ver más' })).toHaveCount(0);
    await oldest.click();
    await expect(title(page)).toHaveText('La más antigua');
    await page.getByRole('banner').getByRole('button', { name: 'Volver' }).click();

    await expect(rows).toHaveCount(21);
    await expect(oldest).toBeFocused();
    await expect(oldest).toBeInViewport();
  });

  // The browser asks the storage for the photo: the security policy and the signed link at once.
  test('shows the list and a recipe with its photo, and deletes it', async ({ page, request }) => {
    const account = await signUpVerified(request);
    const api = await recipesOf(request, account);
    const id = await api.create();
    await api.setPhoto(id);
    await api.create({ title: 'Lentejas de mi abuela', steps: [] });
    await signIn(page, account);
    await page.goto('/recipes');

    const rows = page.getByRole('main').getByRole('listitem');
    await expect(rows).toHaveCount(2);
    await expect(rows.first()).toContainText('Lentejas de mi abuela');
    await expect(rows.first()).toContainText('Faltan los pasos');
    await rows.last().getByRole('link').click();

    await expect(page).toHaveURL(`${WEB_URL}/recipes/${id}`);
    await expect(title(page)).toHaveText('Croquetas de jamón');
    const photo = page.getByRole('img', { name: 'Foto de la receta: Croquetas de jamón' });
    await expect
      .poll(() => photo.evaluate((image: HTMLImageElement) => image.naturalWidth))
      .toBeGreaterThan(0);
    await page
      .getByRole('list', { name: 'Contiene' })
      .getByRole('button', { name: 'leche' })
      .click();
    await expect(page.getByText('Ingredientes con leche: Pan de mi pueblo.')).toBeVisible();
    await expect(page.getByText('Puede haber más alérgenos.')).toBeVisible();
    await expect(page.getByRole('list', { name: 'Ingredientes' })).toContainText(
      '2 unidades de Pan de mi pueblo',
    );

    await page.getByRole('button', { name: 'Borrar la receta' }).click();
    const dialog = page.getByRole('alertdialog');
    await expect(dialog.getByRole('button', { name: 'Conservarla' })).toBeFocused();
    await dialog.getByRole('button', { name: 'Borrar la receta' }).click();

    await expect(page.getByText('hemos borrado «Croquetas de jamón».')).toBeVisible();
    await expect(page).toHaveURL(`${WEB_URL}/recipes`);
    await expect(rows).toHaveCount(1);
    await page.goto(`/recipes/${id}`);
    await expect(title(page)).toHaveText('Receta no disponible');
  });

  // The whole way of a person, with the keyboard inside the sheet, and with the list that the PO approved:
  // choosing an ingredient of it is all it takes for the recipe to declare its allergens.
  test('writes a recipe, saves it halfway and finishes it later', async ({ page, request }) => {
    await signIn(page, await signUpVerified(request));
    await page.goto('/recipes');
    await page.getByRole('link', { name: 'Nueva receta' }).click();
    await expect(title(page)).toHaveText('Nueva receta');

    await page.getByRole('button', { name: 'Guardar como privada' }).click();
    await expect(page.getByLabel('Título')).toBeFocused();
    await page.getByLabel('Título').fill('Sopa de mi abuela');
    await page.getByRole('button', { name: 'Añadir un ingrediente' }).click();
    const sheet = page.getByRole('dialog');
    const field = sheet.getByRole('combobox', { name: 'Ingrediente' });
    await field.fill('harina de trigo');
    await expect(sheet.getByRole('option').first()).toHaveText(/^Harina de trigo/);
    // Escape closes the list first, and only then the sheet.
    await field.press('Escape');
    await expect(sheet.getByRole('listbox')).toHaveCount(0);
    await expect(sheet).toBeVisible();
    await field.press('ArrowDown');
    await field.press('Enter');
    await expect(sheet.getByLabel('Cantidad (opcional)')).toBeFocused();
    await sheet.getByLabel('Cantidad (opcional)').fill('0,5');
    await sheet.getByLabel('Unidad').selectOption({ label: 'kg' });
    await sheet.getByRole('button', { name: 'Añadir', exact: true }).click();
    await expect(sheet).toBeHidden();
    await expect(page.getByRole('button', { name: 'Añadir un ingrediente' })).toBeFocused();
    await page.getByRole('button', { name: 'Guardar como privada' }).click();

    await expect(page.getByText('receta guardada.')).toBeVisible();
    await expect(title(page)).toHaveText('Sopa de mi abuela');
    await expect(page.getByRole('list', { name: 'Ingredientes' })).toHaveText(
      '0,5 kg de harina de trigo',
    );
    await page
      .getByRole('list', { name: 'Contiene' })
      .getByRole('button', { name: 'gluten' })
      .click();
    await expect(page.getByText('Ingredientes con gluten: harina de trigo.')).toBeVisible();
    await expect(page.getByText('Puede haber')).toHaveCount(0);
    const address = page.url();

    await page.getByRole('link', { name: 'Completar la receta' }).click();
    await expect(title(page)).toHaveText('Editar la receta');
    // The phone drops the page halfway: what was written is there, and the next key does not lose it.
    await page.getByRole('textbox', { name: 'Paso 1' }).fill('Calienta');
    await page.reload();
    await expect(page.getByRole('textbox', { name: 'Paso 1' })).toHaveValue('Calienta');
    await expect(page.getByText('estos cambios todavía no están guardados')).toBeVisible();
    await page.getByRole('textbox', { name: 'Paso 1' }).fill('Hierve el caldo.');
    await page.getByRole('button', { name: 'Añadir tiempo y raciones' }).click();
    await expect(page.locator(':focus')).toHaveAccessibleName('Horas');
    const total = page.getByRole('group', { name: '¿En cuánto tiempo está lista? (opcional)' });
    await total.getByLabel('Horas').fill('1');
    await total.getByLabel('Minutos').fill('30');
    await page.getByRole('button', { name: 'Añadir cuánto pasas cocinando' }).click();
    await expect(page.locator(':focus')).toHaveAccessibleName('Horas');
    await page.keyboard.press('Tab');
    await page.keyboard.type('20');
    await page.getByRole('radio', { name: 'Fácil' }).check();
    // Cocotta does not know this one, so the person says what it has (D-INGALLERGENS).
    await page.getByRole('button', { name: 'Añadir un ingrediente' }).click();
    await field.fill('preparado de la abuela');
    await sheet.getByRole('option', { name: /^Usar «preparado de la abuela»/ }).click();
    await sheet.getByRole('button', { name: 'Añadir', exact: true }).click();
    await expect(sheet).toBeHidden();
    await page.getByRole('button', { name: 'Indicar alérgenos de preparado de la abuela' }).click();
    await expect(sheet.getByRole('heading', { name: /^¿Qué alérgenos lleva/ })).toBeFocused();
    await sheet.getByRole('checkbox', { name: 'mostaza' }).click();
    await sheet.getByRole('button', { name: 'Guardar' }).click();
    await expect(sheet).toBeHidden();
    await expect(
      page.getByRole('button', { name: 'Cambiar alérgenos de preparado de la abuela' }),
    ).toBeFocused();
    await page.getByRole('button', { name: 'Guardar la receta' }).click();

    await expect(page).toHaveURL(address);
    await expect(page.getByRole('list', { name: 'Pasos' })).toContainText('Hierve el caldo.');
    await page
      .getByRole('list', { name: 'Contiene' })
      .getByRole('button', { name: 'mostaza' })
      .click();
    await expect(page.getByText('Ingredientes con mostaza: preparado de la abuela.')).toBeVisible();
    await expect(page.getByText('Puede haber más alérgenos.')).toBeVisible();
    await expect(page.getByText('1 h 30 min en total')).toBeVisible();
    await expect(page.getByText('20 min cocinando')).toBeVisible();
    await expect(page.getByText('receta guardada.')).toBeVisible();
    // «Atrás» goes to the list, and never to a form that is done.
    await page.goBack();
    await expect(title(page)).toHaveText('Mis recetas');
  });

  // The preview is a `blob:` of the page and the stored one comes from the storage, so this also proves
  // both sources of the security policy (ADR-0014).
  test('gives a recipe its photo, seen before and after it is saved', async ({ page, request }) => {
    await signIn(page, await signUpVerified(request));
    await page.goto('/recipes/new');
    await page.getByLabel('Título').fill('Arroz con leche');
    await page.getByRole('button', { name: 'Añadir un ingrediente' }).click();
    await page.getByRole('dialog').getByRole('combobox').fill('arroz');
    await page.getByRole('option').first().click();
    await page.getByRole('dialog').getByRole('button', { name: 'Añadir', exact: true }).click();
    const chooser = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: 'Elegir una foto' }).click();
    await (await chooser).setFiles({ name: 'arroz.png', mimeType: 'image/png', buffer: PHOTO });
    // Without a word about it, the photo has the name of its recipe.
    await expect(
      page.getByRole('img', { name: 'Foto de la receta: Arroz con leche' }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Describir la foto' }).click();
    await expect(page.getByLabel('Qué se ve en la foto (opcional)')).toBeFocused();
    await page.getByLabel('Qué se ve en la foto (opcional)').fill('Un cuenco de arroz');
    const shown = () =>
      page
        .getByRole('img', { name: 'Un cuenco de arroz' })
        .evaluate((image: HTMLImageElement) => ({ src: image.src, width: image.naturalWidth }));
    await expect.poll(shown).toMatchObject({ width: 2 });
    expect((await shown()).src).toMatch(/^blob:/);

    await page.getByRole('button', { name: 'Guardar como privada' }).click();

    await expect(page.getByText('receta guardada.')).toBeVisible();
    await expect.poll(shown).toMatchObject({ width: 2 });
    expect((await shown()).src).toMatch(/\/large\.webp\?/);

    await page.getByRole('link', { name: 'Completar la receta' }).click();
    await page.getByRole('button', { name: 'Quitarla' }).click();
    await page.getByRole('button', { name: 'Guardar la receta' }).click();
    await expect(page.getByText('Sin foto')).toBeVisible();
    // D-NOPHOTO: its plate and its cloth, which the policy of the page has to let in.
    await expect
      .poll(() =>
        page
          .getByRole('main')
          .locator('img')
          .evaluateAll((images: HTMLImageElement[]) =>
            images.map((image) => image.naturalWidth > 0),
          ),
      )
      .toEqual([true, true]);
  });

  // What an ingredient has is in its name (T6e): a bread with nuts is not «pan» with a note. «Cambiar»
  // takes the person back to complete it, and stays in its place on the screen with any name.
  test('completes the name of an ingredient, which the list does not know then', async ({
    page,
    request,
  }) => {
    await signIn(page, await signUpVerified(request));
    await page.goto('/recipes/new');
    await page.getByRole('button', { name: 'Añadir un ingrediente' }).click();
    const sheet = page.getByRole('dialog');
    const field = sheet.getByRole('combobox', { name: 'Ingrediente' });
    const change = sheet.getByRole('button', { name: /^Cambiar ingrediente: / });
    const place = async () => {
      await sheet.evaluate((one) =>
        Promise.all(one.getAnimations({ subtree: true }).map((move) => move.finished)),
      );
      return change.boundingBox();
    };

    await field.fill('pan');
    await sheet.getByRole('option', { name: 'Pan', exact: true }).click();
    await expect(sheet.getByText('¿Lleva otro alimento? Cambia el ingrediente.')).toBeVisible();
    await sheet.getByLabel('Cantidad (opcional)').fill('2');
    const short = await place();

    await change.click();
    await expect(sheet.getByRole('heading', { name: 'Cambiar ingrediente' })).toBeVisible();
    await expect(field).toBeFocused();
    await page.keyboard.type(' con nueces');
    await expect(field).toHaveValue('pan con nueces');
    // Three that look like it at most, and what is written, in sight.
    await expect(sheet.getByRole('option')).toHaveCount(4);
    await expect(sheet.getByRole('option').last()).toHaveText(
      'Usar «pan con nueces»Luego podrás indicar sus alérgenos',
    );
    await expect(sheet.getByRole('option').last()).toBeInViewport({ ratio: 1 });
    await sheet.getByRole('option').last().click();
    await expect(sheet.getByRole('heading', { name: 'Pan con nueces' })).toBeFocused();
    await sheet.getByRole('button', { name: 'Añadir', exact: true }).click();
    await expect(
      page.getByRole('button', { name: 'Indicar alérgenos de pan con nueces' }),
    ).toBeVisible();

    // One with a name of several lines, of the list too, so that the rest of the sheet is the same.
    await page.getByRole('button', { name: 'Añadir un ingrediente' }).click();
    await field.fill('gambas fermentadas coreanas');
    await sheet.getByRole('option', { name: /^Gambas fermentadas coreanas/ }).click();
    const title = await sheet.getByRole('heading').boundingBox();
    expect(await place()).toEqual(short);
    expect(title?.height).toBeGreaterThan(50);

    // With the text at 200 %, a word that takes the whole line breaks, and the way out stays in sight.
    const close = sheet.getByRole('button', { name: 'Cerrar' });
    await page.setViewportSize({ width: 360, height: 760 });
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '200%';
    });
    await expect(close).toBeInViewport({ ratio: 1 });
    // As the app marks it, the button leaves the whole line to a title that does not fit next to it.
    await page.evaluate(() => {
      document.documentElement.dataset['textScale'] = 'compact';
    });
    await expect(close).toBeInViewport({ ratio: 1 });
    const [above, under] = [
      await close.boundingBox(),
      await sheet.getByRole('heading').boundingBox(),
    ];
    expect((above?.y ?? 0) + (above?.height ?? 0)).toBeLessThanOrEqual(under?.y ?? 0);
  });

  // D-PUBLISHFLOW, with the history of a real browser: nothing is public until the button that says it,
  // what is written and the photo stay from one screen to the other, and «Atrás» never comes back to
  // one that is done.
  test('publishes a new recipe with its photo, changes it and makes it private', async ({
    page,
    request,
    context,
  }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await signIn(page, await signUpVerified(request));
    await page.goto('/recipes');
    await page.getByRole('link', { name: 'Nueva receta' }).click();
    const add = async (text: string, option: RegExp) => {
      const sheet = page.getByRole('dialog');
      await page.getByRole('button', { name: 'Añadir un ingrediente' }).click();
      await sheet.getByRole('combobox', { name: 'Ingrediente' }).fill(text);
      await sheet.getByRole('option', { name: option }).first().click();
      await sheet.getByRole('button', { name: 'Añadir', exact: true }).click();
      await expect(sheet).toBeHidden();
    };
    await page.getByLabel('Título').fill('Arroz con leche');
    const chooser = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: 'Elegir una foto' }).click();
    await (await chooser).setFiles({ name: 'arroz.png', mimeType: 'image/png', buffer: PHOTO });
    await add('preparado de la abuela', /^Usar/);
    await expect(page.getByText('Para publicarla faltan los pasos y la dificultad.')).toBeVisible();
    await page.getByRole('button', { name: 'Revisar y publicar' }).click();
    await expect(page.getByRole('textbox', { name: 'Paso 1' })).toBeFocused();
    await page.getByRole('textbox', { name: 'Paso 1' }).fill('Remueve sin prisa.');
    await page.getByRole('radio', { name: 'Fácil' }).check();
    await page.getByRole('button', { name: 'Revisar y publicar' }).click();

    await expect(title(page)).toHaveText('Revisar la receta');
    await expect(title(page)).toBeFocused();
    await expect(page.getByText('La podrá ver cualquiera, con tu alias, @')).toBeVisible();
    await page.getByRole('button', { name: 'Indicar alérgenos de preparado de la abuela' }).click();
    await page.getByRole('dialog').getByRole('checkbox', { name: 'mostaza' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Guardar' }).click();
    const box = page.getByRole('checkbox', { name: 'He revisado los ingredientes' });
    await box.click();
    await page.getByRole('banner').getByRole('button', { name: 'Volver' }).click();
    await expect(title(page)).toHaveText('Nueva receta');
    await expect(page.getByRole('img', { name: 'Foto de la receta' })).toBeVisible();
    await page.goForward();
    await expect(box).toBeChecked();
    await page.getByRole('button', { name: 'Publicar receta' }).click();

    await expect(page.getByText('tu receta ya está publicada.')).toBeVisible();
    await expect(title(page)).toBeFocused();
    await expect(page.getByText('La puede ver cualquiera')).toBeVisible();
    await expect(page.getByText('Puede haber más alérgenos.')).toBeVisible();
    const address = page.url();
    await page.getByRole('button', { name: 'Copiar el enlace' }).click();
    await expect(page.getByText('enlace copiado.')).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(address);
    await page.goBack();
    await expect(title(page)).toHaveText('Mis recetas');
    await expect(page.getByRole('main').getByRole('listitem')).toContainText('Pública');

    await page.getByRole('main').getByRole('listitem').getByRole('link').click();
    await page.getByRole('link', { name: 'Editar' }).click();
    await expect(page.getByText('Cualquiera verá los cambios cuando guardes.')).toBeVisible();
    await add('harina de trigo', /^Harina de trigo/);
    await page.getByRole('button', { name: 'Revisar los cambios' }).click();
    await expect(title(page)).toHaveText('Revisar la receta');
    await page.getByRole('button', { name: 'Guardar la receta' }).click();
    await expect(box).toBeFocused();
    await box.click();
    await page.getByRole('button', { name: 'Guardar la receta' }).click();
    await expect(page.getByText('receta guardada.')).toBeVisible();
    await expect(page).toHaveURL(address);

    await page.getByRole('button', { name: 'Hacerla privada' }).click();
    const dialog = page.getByRole('alertdialog');
    await expect(dialog.getByRole('button', { name: 'Cancelar' })).toBeFocused();
    await dialog.getByRole('button', { name: 'Hacerla privada' }).click();
    await expect(page.getByText('tu receta ya es privada.')).toBeVisible();
    await expect(title(page)).toBeFocused();
    await page.reload();
    await expect(page.getByText('Solo la ves tú')).toBeVisible();
    await page.goBack();
    await expect(title(page)).toHaveText('Mis recetas');
  });

  // The browser keeps the history of a page that is loaded again, and never the photo.
  test('goes back to the form when the review is loaded again', async ({ page, request }) => {
    await signIn(page, await signUpVerified(request));
    await page.goto('/recipes/new');
    await page.getByLabel('Título').fill('Pan tostado');
    await page.getByRole('button', { name: 'Añadir un ingrediente' }).click();
    await page.getByRole('dialog').getByRole('combobox').fill('pan candeal de mi pueblo');
    await page.getByRole('option').last().click();
    await page.getByRole('dialog').getByRole('button', { name: 'Añadir', exact: true }).click();
    await page.getByRole('textbox', { name: 'Paso 1' }).fill('Tuesta el pan.');
    await page.getByRole('radio', { name: 'Fácil' }).check();
    const chooser = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: 'Elegir una foto' }).click();
    await (await chooser).setFiles({ name: 'pan.png', mimeType: 'image/png', buffer: PHOTO });
    await page.getByRole('button', { name: 'Revisar y publicar' }).click();
    await expect(title(page)).toHaveText('Revisar la receta');

    await page.reload();

    await expect(title(page)).toHaveText('Nueva receta');
    await expect(page.getByLabel('Título')).toHaveValue('Pan tostado');
    await expect(page.getByText('seguimos por donde lo dejaste')).toBeVisible();
    await expect(page.getByText('no hemos podido recuperar la foto que elegiste.')).toBeVisible();
  });

  // D-FORMRECOVERY: the phone can drop the page at any moment.
  test('offers what was not saved after the page closes, and nothing once signed out', async ({
    page,
    request,
  }) => {
    const account = await signUpVerified(request);
    await signIn(page, account);
    await page.goto('/recipes/new');
    await page.getByLabel('Título').fill('Croquetas');
    await page.getByRole('textbox', { name: 'Paso 1' }).fill('Derrite la mantequilla.');

    await page.goto('/recipes');
    await expect(page.getByText('tienes una receta sin guardar, «Croquetas».')).toBeVisible();
    await page.getByRole('link', { name: 'Seguir' }).click();
    await expect(page.getByLabel('Título')).toHaveValue('Croquetas');
    await expect(page.getByRole('textbox', { name: 'Paso 1' })).toHaveValue(
      'Derrite la mantequilla.',
    );

    await page.goto('/settings');
    await page.getByRole('button', { name: 'Cerrar sesión' }).click();
    await expect(page).toHaveURL(`${WEB_URL}/sign-in`);
    await signIn(page, account);
    await page.goto('/recipes');
    await expect(page.getByText('Todavía no has guardado ninguna.')).toBeVisible();
    await expect(page.getByText('sin guardar')).toHaveCount(0);
  });

  // UXP-1: not even with its address.
  test('says nothing about the recipe of someone else', async ({ page, request }) => {
    const owner = await recipesOf(request, await signUpVerified(request));
    const id = await owner.create();
    await signIn(page, await signUpVerified(request));

    await page.goto(`/recipes/${id}`);

    await expect(title(page)).toHaveText('Receta no disponible');
    await expect(page.getByText('Croquetas')).toHaveCount(0);
  });

  // ADR-0018 § 7: one address for everyone, which stops working once its author makes it private.
  test('shows a public recipe to whoever has its address, without a session', async ({
    page,
    request,
    browser,
  }) => {
    const owner = await recipesOf(request, await signUpVerified(request));
    const id = await owner.create();
    await owner.publish(id);

    await page.goto(`/recipes/${id}`);

    await expect(title(page)).toHaveText('Croquetas de jamón');
    await expect(page.getByRole('link', { name: /^@/ })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Editar' })).toHaveCount(0);

    const other = await browser.newPage();
    await signIn(other, await signUpVerified(request));
    await other.goto(`/recipes/${id}`);
    await expect(title(other)).toHaveText('Croquetas de jamón');

    await owner.unpublish(id);
    await page.reload();
    await expect(title(page)).toHaveText('Receta no disponible');
    await other.close();
  });

  // n1 to n4 of M4: the page cannot say that the recipe is there, only let its author in.
  test('lets the author of a private recipe sign in from its address, and nobody else see it', async ({
    page,
    request,
    browser,
  }) => {
    const account = await signUpOnboarded(request);
    const id = await (await recipesOf(request, account)).create();
    const main = page.getByRole('main');

    await page.goto(`/recipes/${id}`);
    await expect(title(page)).toHaveText('Receta no disponible');
    await expect(main.getByRole('status').filter({ hasText: 'Receta no disponible' })).toHaveCount(
      1,
    );
    await main.getByRole('link', { name: 'Iniciar sesión' }).click();
    await expect(page.getByText('Al entrar, comprobaremos si puedes ver la receta.')).toBeVisible();
    await signInWith(page, account);

    await expect(page).toHaveURL(`${WEB_URL}/recipes/${id}`);
    await expect(title(page)).toHaveText('Croquetas de jamón');
    // The form it already sent is not behind.
    await page.goBack();
    await expect(page).toHaveURL(`${WEB_URL}/recipes/${id}`);

    const other = await browser.newPage();
    await other.goto(`/recipes/${id}`);
    await other.getByRole('banner').getByRole('link', { name: 'Iniciar sesión' }).click();
    await signInWith(other, await signUpOnboarded(request));
    await expect(other).toHaveURL(`${WEB_URL}/recipes/${id}`);
    await expect(title(other)).toHaveText('Receta no disponible');
    await expect(other.getByRole('link', { name: 'Ver otras recetas' })).toBeVisible();
    await expect(other.getByRole('link', { name: 'Iniciar sesión' })).toHaveCount(0);
    await other.close();
  });

  // u1 and u2 of M4: what an alias published, from the alias of a recipe, and back to it.
  test('opens the profile of who published a recipe, and comes back', async ({ page, request }) => {
    const owner = await recipesOf(request, await signUpVerified(request));
    const id = await owner.create();
    await owner.publish(id);
    await page.goto(`/recipes/${id}`);

    const alias = await page.getByRole('link', { name: /^@/ }).innerText();
    await page.getByRole('link', { name: alias }).click();

    await expect(page).toHaveURL(`${WEB_URL}/${alias}`);
    await expect(title(page)).toHaveText(alias);
    await expect(title(page)).toBeFocused();
    await expect(page.getByRole('heading', { name: 'Recetas (1)' })).toBeVisible();
    const card = page.getByRole('link', {
      name: 'Croquetas de jamón 4 h 30 min Dificultad: Difícil Contiene: leche. Puede haber más',
      exact: true,
    });
    await expect(card).toBeVisible();

    await page.getByRole('button', { name: 'Volver' }).click();
    await expect(title(page)).toHaveText('Croquetas de jamón');

    // As some apps write the «@» of a link.
    await page.goto(`/${alias.replace('@', '%40')}`);
    await expect(title(page)).toHaveText(alias);

    await owner.unpublish(id);
    await page.goto(`/${alias}`);
    await expect(title(page)).toHaveText('Perfil no disponible');
  });
});
