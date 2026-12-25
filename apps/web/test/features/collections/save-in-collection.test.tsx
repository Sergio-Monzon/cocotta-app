import type { RecipeCollectionsResponse } from '@cocotta/contracts';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Router } from 'wouter';
import { memoryLocation } from 'wouter/memory-location';

import { SaveInCollection } from '../../../src/features/collections/save-in-collection';
import { AppIntlProvider } from '../../../src/shared/i18n/app-intl-provider';
import { api, json, offline, refusal, type Answer } from './collections-page';

// Keeping a recipe in the collections of whoever is signed in, from its page (c4 to c6b of M4).

const GET = 'GET /recipes/pollo/collections';
const PATCH = 'PATCH /recipes/pollo/collections';

const dinners = {
  id: 'dinners',
  name: 'Cenas rápidas',
  public: false,
  recipeCount: 3,
  hasRecipe: false,
};
const oven = { id: 'oven', name: 'Para el horno', public: true, recipeCount: 1, hasRecipe: false };
const of = (...collections: RecipeCollectionsResponse['collections']) => json({ collections });

function open(answers: Record<string, Answer>, props: { ownPrivate?: boolean } = {}) {
  const { client, reportError, ...rest } = api(answers);
  render(
    <AppIntlProvider>
      <Router hook={memoryLocation({ path: '/recipes/pollo' }).hook}>
        <SaveInCollection recipeId="pollo" client={client} reportError={reportError} {...props} />
      </Router>
    </AppIntlProvider>,
  );
  return { ...rest, reportError };
}

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const box = (name: string) => screen.getByRole('checkbox', { name });
const describedBy = (element: HTMLElement) =>
  document.getElementById(element.getAttribute('aria-describedby') ?? '')?.textContent;
const SAVE = 'Guardar en una colección';

/** Opens the sheet once the page knows the collections. */
async function openSheet() {
  // A real press gives the button the focus, which comes back to it.
  button(/colecci/).focus();
  fireEvent.click(button(/colecci/));
  await waitFor(() => {
    expect(screen.queryByText(/cargando/)).toBeNull();
  });
  return screen.getByRole('dialog');
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('the button (c4)', () => {
  it('says in how many collections the recipe is', async () => {
    open({ [GET]: of({ ...dinners, hasRecipe: true }, oven) });
    expect(button(SAVE)).toBeDefined();
    expect(
      await screen.findByRole('button', { name: 'Guardada en 1 colección · Cambiar' }),
    ).toBeDefined();
  });

  it('says it in the plural too', async () => {
    open({ [GET]: of({ ...dinners, hasRecipe: true }, { ...oven, hasRecipe: true }) });
    expect(
      await screen.findByRole('button', { name: 'Guardada en 2 colecciones · Cambiar' }),
    ).toBeDefined();
  });
});

describe('the sheet (c5)', () => {
  it('lists the collections with who sees each one, checked where the recipe is', async () => {
    open({ [GET]: of({ ...dinners, hasRecipe: true }, oven) });
    await screen.findByRole('button', { name: /Guardada/ });
    const sheet = await openSheet();

    expect(within(sheet).getByRole('heading', { name: SAVE })).toBe(document.activeElement);
    expect(box('Cenas rápidas').getAttribute('aria-checked')).toBe('true');
    expect(describedBy(box('Cenas rápidas'))).toBe('Privada');
    expect(box('Para el horno').getAttribute('aria-checked')).toBe('false');
    expect(describedBy(box('Para el horno'))).toBe('Pública');
  });

  it('says that the others will not see a private recipe, only under a public collection', async () => {
    open({ [GET]: of(dinners, oven) }, { ownPrivate: true });
    await openSheet();
    expect(describedBy(box('Cenas rápidas'))).toBe('Privada');
    expect(describedBy(box('Para el horno'))).toBe(
      'Pública. Tu receta es privada: los demás no la verán.',
    );
  });

  it('changes nothing until «Guardar cambios», sends only what changed and says what it did', async () => {
    const { sent } = open({
      [GET]: of({ ...dinners, hasRecipe: true }, oven, { ...oven, id: 'kept', name: 'Pan' }),
      [PATCH]: of(dinners, { ...oven, hasRecipe: true }, { ...oven, id: 'kept', name: 'Pan' }),
    });
    await screen.findByRole('button', { name: /Guardada/ });
    await openSheet();
    fireEvent.click(box('Cenas rápidas'));
    fireEvent.click(box('Para el horno'));
    // One that goes back to how it was is no change.
    fireEvent.click(box('Pan'));
    fireEvent.click(box('Pan'));
    expect(sent(PATCH)).toEqual([]);

    fireEvent.click(button('Guardar cambios'));
    expect(
      await screen.findByText(/guardada en «Para el horno» y quitada de «Cenas rápidas»\./),
    ).toBeDefined();
    expect(sent(PATCH)).toEqual([{ add: ['oven'], remove: ['dinners'] }]);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(button('Guardada en 1 colección · Cambiar'));
  });

  it.each([
    ['puts it in two', [dinners, oven], /guardada en «Cenas rápidas» y «Para el horno»\./],
    ['takes it out', [{ ...dinners, hasRecipe: true }], /quitada de «Cenas rápidas»\./],
  ])('says it when it %s', async (_, collections, text) => {
    open({
      [GET]: of(...collections),
      [PATCH]: of(...collections.map((one) => ({ ...one, hasRecipe: !one.hasRecipe }))),
    });
    await openSheet();
    for (const { name } of collections) fireEvent.click(box(name));
    fireEvent.click(button('Guardar cambios'));
    expect(await screen.findByText(text)).toBeDefined();
  });

  it('only closes when nothing changed, or when the person closes it', async () => {
    const { sent } = open({ [GET]: of(dinners) });
    await openSheet();
    fireEvent.click(button('Guardar cambios'));
    expect(screen.queryByRole('dialog')).toBeNull();

    await openSheet();
    fireEvent.click(box('Cenas rápidas'));
    fireEvent.click(button('Cerrar'));
    await openSheet();
    // What was not saved is gone.
    expect(box('Cenas rápidas').getAttribute('aria-checked')).toBe('false');
    expect(sent(PATCH)).toEqual([]);
  });

  it('says under the button that a save failed once the sheet is closed', async () => {
    let fail: (reason: Error) => void = () => undefined;
    open({
      [GET]: of(dinners),
      [PATCH]: () =>
        new Promise((_, reject) => {
          fail = reject;
        }),
    });
    await openSheet();
    fireEvent.click(box('Cenas rápidas'));
    fireEvent.click(button('Guardar cambios'));
    fireEvent.click(button('Cerrar'));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
    fail(new TypeError('Failed to fetch'));

    // Not «Tus cambios siguen aquí»: they are gone with the sheet.
    const said = await screen.findByText(/sin conexión/);
    expect(said.textContent).not.toContain('siguen aquí');
    // Opening it again starts afresh.
    fireEvent.click(button(SAVE));
    expect(screen.queryByText(/sin conexión/)).toBeNull();
  });

  it('leaves open the sheet that was opened while an earlier one was being saved', async () => {
    let answer: (response: Response) => void = () => undefined;
    open({
      [GET]: of(dinners, oven),
      [PATCH]: () =>
        new Promise((resolve) => {
          answer = resolve;
        }),
    });
    await openSheet();
    fireEvent.click(box('Cenas rápidas'));
    fireEvent.click(button('Guardar cambios'));
    fireEvent.click(button('Cerrar'));
    await openSheet();
    fireEvent.click(box('Para el horno'));
    answer(Response.json({ collections: [{ ...dinners, hasRecipe: true }, oven] }));

    await waitFor(() => {
      expect(box('Cenas rápidas').getAttribute('aria-checked')).toBe('true');
    });
    expect(screen.getByRole('dialog')).toBeDefined();
    expect(box('Para el horno').getAttribute('aria-checked')).toBe('true');
  });

  it('tries again when it could not read the collections', async () => {
    const { answers } = open({ [GET]: offline });
    fireEvent.click(button(SAVE));
    expect(await screen.findByText(/no hemos podido cargar tus colecciones/)).toBeDefined();
    answers[GET] = of(dinners);
    fireEvent.click(button('Reintentar'));
    expect(await screen.findByRole('checkbox', { name: 'Cenas rápidas' })).toBeDefined();
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: SAVE }));
  });

  it.each([
    [
      'there is no connection',
      offline,
      /sin conexión\. Tus cambios siguen aquí: vuelve a intentarlo cuando tengas conexión\./,
    ],
    [
      'the recipe can no longer be seen',
      refusal('RECIPE_NOT_FOUND', 404),
      /esta receta ya no se puede guardar\. Puede que la hayan borrado o que ya no sea pública\./,
    ],
  ])('stays with what was chosen when %s', async (_, answer, text) => {
    open({ [GET]: of(dinners), [PATCH]: answer });
    await openSheet();
    fireEvent.click(box('Cenas rápidas'));
    fireEvent.click(button('Guardar cambios'));
    expect(await screen.findByText(text)).toBeDefined();
    expect(box('Cenas rápidas').getAttribute('aria-checked')).toBe('true');
  });

  it('reads the list again when another tab deleted one of them', async () => {
    const { answers } = open({
      [GET]: of(dinners, oven),
      [PATCH]: refusal('COLLECTION_NOT_FOUND', 404),
    });
    await openSheet();
    fireEvent.click(box('Cenas rápidas'));
    fireEvent.click(box('Para el horno'));
    answers[GET] = of(oven);
    fireEvent.click(button('Guardar cambios'));
    expect(
      await screen.findByText(/la colección «Cenas rápidas» ya no existe\. Revisa la lista\./),
    ).toBeDefined();
    await waitFor(() => {
      expect(screen.queryByRole('checkbox', { name: 'Cenas rápidas' })).toBeNull();
    });
    expect(box('Para el horno').getAttribute('aria-checked')).toBe('true');
  });
});

describe('a new collection, in the same sheet (c6 and c6b)', () => {
  const name = () => screen.getByLabelText<HTMLInputElement>('Nombre');

  it('is asked for at once when there is none', async () => {
    const { sent } = open({
      [GET]: of(),
      [PATCH]: of({ ...dinners, hasRecipe: true }),
    });
    const sheet = await openSheet();
    expect(within(sheet).getByRole('heading', { name: SAVE })).toBeDefined();
    expect(
      screen.getByText(
        'Todavía no tienes colecciones. Ponle nombre a la primera. Será privada; puedes cambiarlo después.',
      ),
    ).toBeDefined();
    expect(screen.queryByRole('button', { name: 'Volver a tus colecciones' })).toBeNull();
    fireEvent.change(name(), { target: { value: ' Cenas  rápidas ' } });
    fireEvent.click(button('Crear y guardar'));
    expect(await screen.findByText(/guardada en «Cenas rápidas»\./)).toBeDefined();
    expect(sent(PATCH)).toEqual([{ add: [], remove: [], create: 'Cenas rápidas' }]);
  });

  // The sheet is still on screen while it moves away.
  it('keeps what it showed while the sheet leaves, although there is one now', async () => {
    open({ [GET]: of(), [PATCH]: of({ ...dinners, hasRecipe: true }) });
    const sheet = await openSheet();
    fireEvent.change(within(sheet).getByRole('textbox'), { target: { value: 'Cenas rápidas' } });
    fireEvent.click(button('Crear y guardar'));

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
    expect(sheet.textContent).toContain('Todavía no tienes colecciones.');
    expect(sheet.textContent).not.toContain('Cenas rápidas');
  });

  it('is saved together with the boxes that were changed', async () => {
    const { sent } = open({
      [GET]: of(dinners),
      [PATCH]: of(
        { ...oven, id: 'new', name: 'Domingos', public: false, hasRecipe: true },
        { ...dinners, hasRecipe: true },
      ),
    });
    await openSheet();
    fireEvent.click(box('Cenas rápidas'));
    fireEvent.click(button('Nueva colección'));

    const title = screen.getByRole('heading', { name: 'Nueva colección' });
    expect(document.activeElement).toBe(title);
    expect(
      screen.getByText('Ponle un nombre. Será privada; puedes cambiarlo después.'),
    ).toBeDefined();
    fireEvent.change(name(), { target: { value: 'Domingos' } });
    fireEvent.click(button('Volver a tus colecciones'));
    expect(document.activeElement).toBe(button('Nueva colección'));
    expect(box('Cenas rápidas').getAttribute('aria-checked')).toBe('true');

    fireEvent.click(button('Nueva colección'));
    expect(name().value).toBe('Domingos');
    fireEvent.click(button('Crear y guardar'));
    expect(await screen.findByText(/guardada en «Cenas rápidas» y «Domingos»\./)).toBeDefined();
    expect(sent(PATCH)).toEqual([{ add: ['dinners'], remove: [], create: 'Domingos' }]);
  });

  it('asks for the name, in its field', async () => {
    const { sent } = open({ [GET]: of() });
    await openSheet();
    fireEvent.click(button('Crear y guardar'));
    expect(name().getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(name());
    expect(sent(PATCH)).toEqual([]);
  });

  it('says when it can create another one after the quota of the day', async () => {
    open({
      [GET]: of(),
      [PATCH]: refusal('COLLECTIONS_DAILY_FULL', 429),
    });
    await openSheet();
    fireEvent.change(name(), { target: { value: 'Una' } });
    fireEvent.click(button('Crear y guardar'));
    expect(
      await screen.findByText(/ya has creado 50 colecciones en las últimas 24 horas/),
    ).toBeDefined();
  });
});
