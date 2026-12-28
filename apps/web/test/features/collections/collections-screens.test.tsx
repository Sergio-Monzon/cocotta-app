import type { CollectionCoverPageResponse, CollectionListResponse } from '@cocotta/contracts';
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { clearCollectionNotice } from '../../../src/features/collections/collection-handover';
import { FROM_COLLECTION_STATE } from '../../../src/features/collections/collection-routes';
import { CodedError } from '../../../src/shared/errors/coded-error';
import { CODES } from '../../../src/shared/errors/codes';
import { DINNERS, done, json, offline, openAt, refusal } from './collections-page';

// The collections of whoever is signed in (c1 to c3 and c7 to c9 of M4), as a person uses them, with the
// API that each test gives.

const LIST: CollectionListResponse = {
  collections: [
    { id: 'dinners', name: 'Cenas rápidas', public: false, recipeCount: 3 },
    { id: 'oven', name: 'Para el horno', public: true, recipeCount: 1 },
  ],
};
const recipe = {
  id: 'one',
  title: 'Tortilla',
  totalMinutes: null,
  difficulty: null,
  hasSteps: true,
  photo: null,
  published: false,
};
// Two in this page, and more in others.
const RECIPES = { recipes: [recipe, { ...recipe, id: 'two' }], next: null, total: 23 };
const THEIRS = 'GET /collections/dinners';

const heading = (name: string) => screen.findByRole('heading', { level: 1, name });
const button = (name: string) => screen.getByRole('button', { name });
const link = (name: string | RegExp) => screen.getByRole('link', { name });
const type = (label: string, value: string) => {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
};

beforeEach(() => {
  clearCollectionNotice();
  window.history.replaceState(null, '');
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('«Tu recetario» (c1 and c2)', () => {
  it('opens «Mis recetas» and each collection, with how many recipes and who sees it', async () => {
    openAt('/cookbook', { 'GET /recipes': json(RECIPES), 'GET /collections': json(LIST) });

    const list = await screen.findByRole('list', { name: 'Colecciones' });
    expect(await heading('Tu recetario')).toBeDefined();
    expect(link('Mis recetas 23 recetas').getAttribute('href')).toBe('/recipes');
    expect(
      within(list)
        .getAllByRole('link')
        .map((one) => [one.getAttribute('href'), one.textContent]),
    ).toEqual([
      ['/collections/dinners', 'Cenas rápidas 3 recetas Privada'],
      ['/collections/oven', 'Para el horno 1 receta Pública'],
    ]);
    expect(link('Nueva colección').getAttribute('href')).toBe('/collections/new');
    expect(screen.queryByText(/Reúne las recetas/)).toBeNull();
  });

  it('says what they are for when there is none', async () => {
    openAt('/cookbook', {
      'GET /recipes': json(RECIPES),
      'GET /collections': json({ collections: [] }),
    });

    expect(
      await screen.findByText(
        'Reúne las recetas que quieras tener a mano, tuyas o de otras personas.',
      ),
    ).toBeDefined();
    expect(screen.queryByRole('list')).toBeNull();
  });

  it('opens «Mis recetas» also while nobody knows how many there are', async () => {
    openAt('/cookbook', { 'GET /recipes': offline, 'GET /collections': json(LIST) });

    await screen.findByRole('list', { name: 'Colecciones' });
    expect(link('Mis recetas').getAttribute('href')).toBe('/recipes');
  });

  it('never says that there are none before it knows, and tries again', async () => {
    const { answers } = openAt('/cookbook', {
      'GET /recipes': json(RECIPES),
      'GET /collections': offline,
    });

    expect(await screen.findByText(/cargando tus colecciones…/)).toBeDefined();
    expect(await screen.findByText(/no hemos podido cargar tus colecciones/)).toBeDefined();
    expect(screen.queryByText(/Reúne las recetas/)).toBeNull();

    answers['GET /collections'] = json(LIST);
    const retry = button('Reintentar');
    retry.focus();
    fireEvent.click(retry);
    await screen.findByRole('list', { name: 'Colecciones' });
    // «Reintentar» is gone, and the focus never falls to the page.
    expect(document.activeElement).toBe(await heading('Tu recetario'));
  });

  it('reports an answer that breaks the contract, with its code alone', async () => {
    const { reportError } = openAt('/cookbook', {
      'GET /recipes': json(RECIPES),
      'GET /collections': json({ collections: [{ id: 'x' }] }),
    });

    await screen.findByText(/no hemos podido cargar tus colecciones/);
    expect(reportError).toHaveBeenCalledExactlyOnceWith(
      new CodedError(CODES.API_CONTRACT_MISMATCH),
    );
  });
});

describe('a new collection (c3)', () => {
  it('starts as private, and opens once it is created', async () => {
    const { sent, location } = openAt('/collections/new', {
      'POST /collections': json({ ...DINNERS, recipes: [], recipeCount: 0 }, 201),
      [THEIRS]: json({ ...DINNERS, recipes: [], recipeCount: 0 }),
    });

    expect(await heading('Nueva colección')).toBeDefined();
    expect(screen.getByRole<HTMLInputElement>('radio', { name: 'Privada' }).checked).toBe(true);
    type('Nombre', '  Cenas   rápidas ');
    type('Descripción (opcional)', 'Para los martes.');
    fireEvent.click(button('Crear la colección'));

    expect(await heading('Cenas rápidas')).toBeDefined();
    expect(sent('POST /collections')).toEqual([
      { name: 'Cenas rápidas', description: 'Para los martes.', public: false },
    ]);
    // It took the place of the form, so «Atrás» never comes back to one that is done.
    expect(location.history).toEqual(['/collections/dinners']);
  });

  it('creates a public one', async () => {
    const { sent } = openAt('/collections/new', {
      'POST /collections': json({ ...DINNERS, public: true }, 201),
      [THEIRS]: json({ ...DINNERS, public: true }),
    });

    type('Nombre', 'Cenas rápidas');
    const choice = screen.getByRole('radio', { name: 'Pública' });
    expect(
      document.getElementById(choice.getAttribute('aria-describedby') ?? '')?.textContent,
    ).toBe('Cuando tenga alguna receta pública, la verá cualquiera, con tu alias.');
    fireEvent.click(choice);
    fireEvent.click(button('Crear la colección'));
    await heading('Cenas rápidas');
    expect(sent('POST /collections')).toEqual([
      { name: 'Cenas rápidas', description: '', public: true },
    ]);
  });

  it('asks for the name, in its field, and sends nothing without it', async () => {
    const { sent } = openAt('/collections/new', {});

    type('Nombre', '   ');
    fireEvent.click(button('Crear la colección'));
    const field = screen.getByLabelText('Nombre');
    expect(field.getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByText(/escribe un nombre para la colección\./)).toBeDefined();
    await waitFor(() => {
      expect(document.activeElement).toBe(field);
    });
    expect(sent('POST /collections')).toEqual([]);

    // It goes away with what puts it right.
    type('Nombre', 'C');
    expect(field.getAttribute('aria-invalid')).toBeNull();
  });

  it('takes no more than the limits of the domain', () => {
    openAt('/collections/new', {});
    expect(screen.getByLabelText<HTMLInputElement>('Nombre').maxLength).toBe(80);
    expect(screen.getByLabelText<HTMLTextAreaElement>('Descripción (opcional)').maxLength).toBe(
      300,
    );
  });

  it.each([
    ['no connection', offline, /sin conexión/],
    ['a failure of ours', refusal('INTERNAL', 500), /algo ha fallado por nuestra parte/],
    ['too many requests', refusal('REQUESTS_TOO_FAST', 429), /vas muy rápido/],
    [
      'the quota of the day',
      refusal('COLLECTIONS_DAILY_FULL', 429),
      /ya has creado 50 colecciones en las últimas 24 horas\. Podrás crear otra dentro de 24 horas como mucho\./,
    ],
  ])('says it on %s, and keeps what was written', async (_, answer, text) => {
    openAt('/collections/new', { 'POST /collections': answer });

    type('Nombre', 'Cenas');
    fireEvent.click(button('Crear la colección'));
    expect(await screen.findByText(text)).toBeDefined();
    expect(screen.getByLabelText<HTMLInputElement>('Nombre').value).toBe('Cenas');
  });

  it('sends it once, however many times it is pressed', async () => {
    const { sent } = openAt('/collections/new', {
      'POST /collections': () => new Promise(() => undefined),
    });
    type('Nombre', 'Cenas');
    fireEvent.click(button('Crear la colección'));
    fireEvent.submit(screen.getByLabelText('Nombre').closest('form') as HTMLFormElement);
    await waitFor(() => {
      expect(sent('POST /collections')).toHaveLength(1);
    });
    expect(button('Crear la colección').getAttribute('aria-disabled')).toBe('true');
  });
});

describe('a collection of one’s own (c7)', () => {
  const rows = async () => {
    const list = await screen.findByRole('list', { name: 'Cenas rápidas' });
    return within(list).getAllByRole('listitem');
  };

  it('shows each recipe with its author and its allergens, and a hole for one that is gone', async () => {
    openAt('/collections/dinners', { [THEIRS]: json(DINNERS) });

    const [pollo, pizza, gone] = await rows();
    expect(screen.getByText('3 recetas')).toBeDefined();
    expect(screen.getByText('Privada')).toBeDefined();
    expect(screen.getByText('Para los martes.')).toBeDefined();
    expect(link('Editar la colección').getAttribute('href')).toBe('/collections/dinners/edit');

    const title = within(pollo as HTMLElement).getByRole('link', {
      name: 'Pollo con quinoa y brócoli',
    });
    expect(title.getAttribute('href')).toBe('/recipes/pollo');
    expect(pollo?.textContent).toContain('@dani_fogones');
    expect(pollo?.textContent).toContain('Contiene: gluten y soja');

    expect(pizza?.textContent).toContain('Tuya · Privada');
    expect(pizza?.textContent).toContain('Contiene: gluten y leche. Puede haber más');
    // Before «Quitar» for whoever hears it, although it is seen under it.
    expect(pizza?.textContent).toMatch(/Puede haber más.*Quitar/);

    expect(gone?.textContent).toContain('Receta no disponible');
    expect(gone?.textContent).toContain('Puede que la hayan borrado o que ya no sea pública.');
    expect(within(gone as HTMLElement).queryByRole('link')).toBeNull();
  });

  // WCAG 3.3.4: in its own place, so that no other row moves under the finger.
  it('takes a recipe out, says so in its place and can undo it', async () => {
    const { sent, answers } = openAt('/collections/dinners', {
      [THEIRS]: json(DINNERS),
      'PATCH /recipes/pollo/collections': json({ collections: [] }),
    });

    await rows();
    fireEvent.click(button('Quitar «Pollo con quinoa y brócoli»'));
    const undo = await screen.findByRole('button', {
      name: 'Deshacer: guardar otra vez «Pollo con quinoa y brócoli»',
    });
    expect(document.activeElement).toBe(undo);
    const [pollo] = await rows();
    expect(pollo?.textContent).toContain('has quitado «Pollo con quinoa y brócoli».');
    expect(within(pollo as HTMLElement).queryByRole('link')).toBeNull();
    expect(screen.getByText('2 recetas')).toBeDefined();

    answers['PATCH /recipes/pollo/collections'] = offline;
    fireEvent.click(undo);
    await screen.findByText(
      /no hemos podido devolver «Pollo con quinoa y brócoli» a la colección\./,
    );
    // Nothing was undone: the same button, with the focus, now says that it tries again.
    expect(undo.textContent).toBe('Reintentar');
    expect(
      screen.getByRole('button', {
        name: 'Reintentar: devolver «Pollo con quinoa y brócoli» a la colección',
      }),
    ).toBe(undo);
    expect(undo.isConnected).toBe(true);
    expect(screen.getByText('2 recetas')).toBeDefined();

    answers['PATCH /recipes/pollo/collections'] = json({ collections: [] });
    fireEvent.click(undo);
    const quit = await screen.findByRole('button', { name: 'Quitar «Pollo con quinoa y brócoli»' });
    expect(document.activeElement).toBe(quit);
    expect(screen.getByRole('link', { name: 'Pollo con quinoa y brócoli' })).toBeDefined();
    expect(screen.getByText('3 recetas')).toBeDefined();
    expect(sent('PATCH /recipes/pollo/collections')).toEqual([
      { add: [], remove: ['dinners'] },
      { add: ['dinners'], remove: [] },
      { add: ['dinners'], remove: [] },
    ]);
  });

  // T7e: as the public lists do. The first new one has no link, because it is no longer there.
  it('brings more on request, and counts them all with the ones taken out in any page', async () => {
    const next = '1798000000000000_6f1c1f0e-8a2b-4c1e-9d7a-0a5e3c1b2d4f';
    const more = `${THEIRS}?after=${next}`;
    const [pollo, pizza, gone] = DINNERS.recipes;
    const { answers, sent } = openAt('/collections/dinners', {
      [THEIRS]: json({ ...DINNERS, recipeCount: 23, recipes: [pollo], next }),
      [more]: json({}, 500),
      'PATCH /recipes/pollo/collections': json({ collections: [] }),
      'PATCH /recipes/pizza/collections': json({ collections: [] }),
    });
    expect(await screen.findByText('23 recetas')).toBeDefined();
    fireEvent.click(button('Quitar «Pollo con quinoa y brócoli»'));
    expect(await screen.findByText('22 recetas')).toBeDefined();

    // As a real press does.
    button('Ver más').focus();
    fireEvent.click(button('Ver más'));
    expect(await screen.findByText(/no hemos podido cargar las recetas/)).toBeDefined();
    expect(screen.getAllByRole('listitem')).toHaveLength(1);

    // The API no longer counts the one that was taken out.
    answers[more] = json({ ...DINNERS, recipeCount: 22, recipes: [gone, pizza], next: null });
    fireEvent.click(button('Reintentar'));

    const added = await screen.findByRole('button', { name: 'Quitar la receta no disponible' });
    expect(document.activeElement).toBe(added);
    expect(screen.getByText('22 recetas')).toBeDefined();
    expect(screen.getByText('has quitado «Pollo con quinoa y brócoli».')).toBeDefined();
    expect(screen.queryByRole('button', { name: 'Ver más' })).toBeNull();
    expect(sent(THEIRS)).toHaveLength(1);

    fireEvent.click(button('Quitar «Pizza casera de beicon»'));
    expect(await screen.findByText('21 recetas')).toBeDefined();
  });

  it('says that it is not there when another tab deleted it before the next page', async () => {
    const next = '1798000000000000_6f1c1f0e-8a2b-4c1e-9d7a-0a5e3c1b2d4f';
    openAt('/collections/dinners', {
      [THEIRS]: json({ ...DINNERS, next }),
      [`${THEIRS}?after=${next}`]: refusal('COLLECTION_NOT_FOUND', 404),
    });

    fireEvent.click(await screen.findByRole('button', { name: 'Ver más' }));

    // Its button went away with the list, so the title takes the focus, also on the first load.
    const unavailable = await heading('Colección no disponible');
    expect(document.activeElement).toBe(unavailable);
  });

  it('leaves the focus on a row in use when the next page arrives', async () => {
    const next = '1798000000000000_6f1c1f0e-8a2b-4c1e-9d7a-0a5e3c1b2d4f';
    const [pollo, pizza] = DINNERS.recipes;
    let arrive: (response: Response) => void = () => undefined;
    openAt('/collections/dinners', {
      [THEIRS]: json({ ...DINNERS, recipes: [pollo], next }),
      [`${THEIRS}?after=${next}`]: () =>
        new Promise((resolve) => {
          arrive = resolve;
        }),
      'PATCH /recipes/pollo/collections': json({ collections: [] }),
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Ver más' }));
    fireEvent.click(button('Quitar «Pollo con quinoa y brócoli»'));
    const undo = await screen.findByRole('button', { name: /^Deshacer/ });
    undo.focus();

    arrive(Response.json({ ...DINNERS, recipes: [pizza], next: null }));

    await screen.findByRole('link', { name: /^Pizza/ });
    expect(document.activeElement).toBe(undo);
  });

  it('takes out another one while the first is on its way', async () => {
    let answerFirst: (response: Response) => void = () => undefined;
    const { sent } = openAt('/collections/dinners', {
      [THEIRS]: json(DINNERS),
      'PATCH /recipes/pollo/collections': () =>
        new Promise((resolve) => {
          answerFirst = resolve;
        }),
      'PATCH /recipes/pizza/collections': json({ collections: [] }),
    });

    await rows();
    const first = button('Quitar «Pollo con quinoa y brócoli»');
    fireEvent.click(first);
    fireEvent.click(first);
    fireEvent.click(button('Quitar «Pizza casera de beicon»'));
    await screen.findByText(/has quitado «Pizza casera de beicon»\./);
    answerFirst(Response.json({ collections: [] }));
    await screen.findByText(/has quitado «Pollo con quinoa y brócoli»\./);

    // Each one once, however many times it is pressed.
    expect(sent('PATCH /recipes/pollo/collections')).toHaveLength(1);
    expect(screen.getByText('1 receta')).toBeDefined();
  });

  it('asks before it takes out one that is gone, which cannot be undone', async () => {
    const { sent } = openAt('/collections/dinners', {
      [THEIRS]: json(DINNERS),
      'PATCH /recipes/gone/collections': json({ collections: [] }),
    });

    await rows();
    const quit = button('Quitar la receta no disponible');
    quit.focus();
    fireEvent.click(quit);
    const dialog = screen.getByRole('alertdialog', { name: '¿Quitar la receta no disponible?' });
    expect(dialog.textContent).toContain(
      'No se puede deshacer, aunque la receta vuelva a estar disponible.',
    );
    fireEvent.click(button('Conservarla'));
    expect(sent('PATCH /recipes/gone/collections')).toEqual([]);

    fireEvent.click(quit);
    fireEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Quitar' }),
    );
    await screen.findByText(/has quitado la receta no disponible\./);
    const [, , gone] = await rows();
    expect(document.activeElement).toBe(gone);
    expect(screen.queryByRole('button', { name: /Deshacer/ })).toBeNull();
    expect(sent('PATCH /recipes/gone/collections')).toEqual([{ add: [], remove: ['dinners'] }]);
  });

  it('says how to fill an empty one, and does not count what is not there', async () => {
    openAt('/collections/dinners', {
      [THEIRS]: json({ ...DINNERS, recipeCount: 0, recipes: [] }),
    });

    expect(await screen.findByRole('heading', { name: 'No hay recetas aquí' })).toBeDefined();
    expect(screen.getByText('Abre una receta y guárdala en esta colección.')).toBeDefined();
    expect(link('Explorar recetas').getAttribute('href')).toBe('/');
    expect(screen.queryByText('0 recetas')).toBeNull();
  });

  it('keeps the recipe and says why in its row when it cannot take it out', async () => {
    openAt('/collections/dinners', {
      [THEIRS]: json(DINNERS),
      'PATCH /recipes/pizza/collections': offline,
    });

    await rows();
    fireEvent.click(button('Quitar «Pizza casera de beicon»'));
    await screen.findByText(/no hemos podido quitarla\. Vuelve a intentarlo\./);
    const [, pizza] = await rows();
    expect(pizza?.textContent).toContain('no hemos podido quitarla');
  });

  it('says that it is not there, and tries again only what failed', async () => {
    const { answers } = openAt('/collections/dinners', { [THEIRS]: offline });
    await screen.findByText(/no hemos podido cargar la colección/);

    // Nor is it a public one of someone else.
    answers[THEIRS] = refusal('COLLECTION_NOT_FOUND', 404);
    answers['GET /public/collections/dinners'] = refusal('COLLECTION_NOT_FOUND', 404);
    answers['GET /public/recipes?collection=dinners'] = json({ recipes: [], next: null });
    button('Reintentar').focus();
    fireEvent.click(button('Reintentar'));
    expect(await heading('Colección no disponible')).toBe(document.activeElement);
    expect(screen.getByText('Puede que la hayan borrado o que ya no sea pública.')).toBeDefined();
    expect(link('Ver otras recetas').getAttribute('href')).toBe('/');
    expect(screen.queryByRole('link', { name: 'Iniciar sesión' })).toBeNull();
  });
});

describe('coming back to a collection', () => {
  it('gives the focus to the recipe that was opened', async () => {
    openAt('/collections/dinners', { [THEIRS]: json(DINNERS) });
    const opened = await screen.findByRole('link', { name: 'Pizza casera de beicon' });
    fireEvent.click(opened);
    cleanup();

    openAt('/collections/dinners', { [THEIRS]: json(DINNERS) });
    expect(await screen.findByRole('link', { name: 'Pizza casera de beicon' })).toBe(
      document.activeElement,
    );
  });

  it('goes back in the history from the form that its page opened', async () => {
    const { location } = openAt('/collections/dinners/edit', {
      [THEIRS]: json(DINNERS),
      'PUT /collections/dinners': json(DINNERS),
    });
    window.history.replaceState(FROM_COLLECTION_STATE, '');
    const goBack = vi.spyOn(window.history, 'back').mockImplementation(() => undefined);
    await heading('Editar la colección');
    fireEvent.click(button('Guardar cambios'));
    await waitFor(() => {
      expect(goBack).toHaveBeenCalledOnce();
    });
    expect(location.history).toEqual(['/collections/dinners/edit']);
    goBack.mockRestore();
  });
});

describe('changing a collection (c8 and c9)', () => {
  const EDIT = '/collections/dinners/edit';

  it('starts with what it has, saves it whole and says so on its page', async () => {
    const changed = { ...DINNERS, name: 'Cenas' };
    const { sent, answers } = openAt(EDIT, {
      [THEIRS]: json(DINNERS),
      'PUT /collections/dinners': json(changed),
    });

    expect(await heading('Editar la colección')).toBeDefined();
    expect(screen.getByLabelText<HTMLInputElement>('Nombre').value).toBe('Cenas rápidas');
    expect(screen.getByLabelText<HTMLTextAreaElement>('Descripción (opcional)').value).toBe(
      'Para los martes.',
    );
    type('Nombre', 'Cenas');
    answers[THEIRS] = json(changed);
    fireEvent.click(button('Guardar cambios'));

    expect(await heading('Cenas')).toBeDefined();
    expect(sent('PUT /collections/dinners')).toEqual([
      { name: 'Cenas', description: 'Para los martes.', public: false },
    ]);
    expect(await screen.findByText(/colección guardada\./)).toBeDefined();
  });

  it('says, before it is public, how many of its own recipes nobody else will see', async () => {
    openAt(EDIT, { [THEIRS]: json(DINNERS) });

    await heading('Editar la colección');
    const text =
      /dentro hay 1 receta tuya que es privada\. Los demás no la verán mientras siga siendo privada\./;
    expect(screen.queryByText(text)).toBeNull();
    fireEvent.click(screen.getByRole('radio', { name: 'Pública' }));
    expect(screen.getByText(text)).toBeDefined();
    fireEvent.click(screen.getByRole('radio', { name: 'Privada' }));
    expect(screen.queryByText(text)).toBeNull();
  });

  it('asks before it deletes it, and «Tu recetario» says that it is gone', async () => {
    const { location, sent } = openAt(EDIT, {
      [THEIRS]: json(DINNERS),
      'DELETE /collections/dinners': done,
      'GET /recipes': json(RECIPES),
      'GET /collections': json({ collections: [] }),
    });

    await heading('Editar la colección');
    fireEvent.click(button('Borrar la colección'));
    const dialog = screen.getByRole('alertdialog', { name: '¿Borrar «Cenas rápidas»?' });
    expect(dialog.textContent).toContain(
      'Se borra la colección, no sus recetas. No se puede deshacer.',
    );
    fireEvent.click(within(dialog).getByRole('button', { name: 'Conservarla' }));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(sent('DELETE /collections/dinners')).toEqual([]);

    fireEvent.click(button('Borrar la colección'));
    fireEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Borrar la colección' }),
    );
    expect(await heading('Tu recetario')).toBeDefined();
    expect(await screen.findByText(/hemos borrado «Cenas rápidas»\./)).toBeDefined();
    expect(location.history).toEqual(['/cookbook']);
  });

  it('is deleted also when another tab did it first', async () => {
    openAt(EDIT, {
      [THEIRS]: json(DINNERS),
      'DELETE /collections/dinners': refusal('COLLECTION_NOT_FOUND', 404),
      'GET /recipes': json(RECIPES),
      'GET /collections': json({ collections: [] }),
    });
    await heading('Editar la colección');
    fireEvent.click(button('Borrar la colección'));
    fireEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Borrar la colección' }),
    );
    expect(await heading('Tu recetario')).toBeDefined();
  });

  it('stays, and says why, when it cannot delete it', async () => {
    openAt(EDIT, { [THEIRS]: json(DINNERS), 'DELETE /collections/dinners': offline });
    await heading('Editar la colección');
    fireEvent.click(button('Borrar la colección'));
    fireEvent.click(
      within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Borrar la colección' }),
    );
    expect(await screen.findByText(/sin conexión/)).toBeDefined();
  });

  it.each([
    ['when it opens', { [THEIRS]: refusal('COLLECTION_NOT_FOUND', 404) }, false],
    [
      'when it saves',
      {
        [THEIRS]: json(DINNERS),
        'PUT /collections/dinners': refusal('COLLECTION_NOT_FOUND', 404),
      },
      true,
    ],
  ])('says that it is not there %s', async (_, answers, saves) => {
    openAt(EDIT, answers);
    if (saves) {
      await heading('Editar la colección');
      fireEvent.click(button('Guardar cambios'));
    }
    expect(await heading('Colección no disponible')).toBeDefined();
  });
});

describe('the recipe that represents a collection (T7i)', () => {
  const EDIT = '/collections/dinners/edit';
  const COVERS = 'GET /collections/dinners/covers';
  const PUBLIC = { ...DINNERS, public: true };
  const cover = (id: string, title: string, alias: string | null = 'dani_fogones') => ({
    id,
    title,
    alias,
    photo: `https://photos.test/${id}`,
  });
  const PAGE: CollectionCoverPageResponse = {
    covers: [cover('tarta', 'Tarta de queso'), cover('pizza', 'Pizza'), cover('crema', 'Crema')],
    next: null,
  };
  const SAVED = { 'PUT /collections/dinners': json(PUBLIC) };
  const section = () => screen.queryByRole('group', { name: 'Foto de la colección' });
  const change = () => button('Cambiar la foto');
  const describedBy = (element: HTMLElement) =>
    document.getElementById(element.getAttribute('aria-describedby') ?? '')?.textContent;
  const open = () => {
    change().focus();
    fireEvent.click(change());
    return screen.getByRole('dialog', { name: 'Elige una receta' });
  };
  const options = (sheet: HTMLElement) =>
    within(within(sheet).getByRole('list')).getAllByRole('button');
  const saves = async (sent: (key: string) => unknown[]) => {
    fireEvent.click(button('Guardar cambios'));
    await waitFor(() => {
      expect(sent('PUT /collections/dinners')).toHaveLength(1);
    });
    return sent('PUT /collections/dinners')[0];
  };

  it('offers it only for a public one with two recipes to choose from', async () => {
    openAt(EDIT, { [THEIRS]: json(DINNERS), [COVERS]: json(PAGE) });
    await heading('Editar la colección');
    expect(section()).toBeNull();
    fireEvent.click(screen.getByRole('radio', { name: 'Pública' }));
    expect(section()?.textContent).toBe('Foto de la colecciónTarta de quesoCambiar');
    expect(section()?.querySelector('img')?.getAttribute('src')).toBe('https://photos.test/tarta');

    cleanup();
    openAt(EDIT, {
      [THEIRS]: json(PUBLIC),
      [COVERS]: json({ ...PAGE, covers: PAGE.covers.slice(0, 1) }),
    });
    await heading('Editar la colección');
    expect(section()).toBeNull();
  });

  it('changes it with one tap, and saves it with the rest', async () => {
    const { sent } = openAt(EDIT, { [THEIRS]: json(PUBLIC), [COVERS]: json(PAGE), ...SAVED });
    await heading('Editar la colección');
    expect(describedBy(change())).toBe('Tarta de queso');

    let sheet = open();
    expect(
      options(sheet).map((one) => [one.textContent, one.getAttribute('aria-current')]),
    ).toEqual([
      ['Tarta de queso', 'true'],
      ['Pizza', null],
      ['Crema', null],
    ]);
    expect(document.activeElement).toBe(options(sheet)[0]);
    fireEvent.click(within(sheet).getByRole('button', { name: 'Crema' }));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(change());
    expect(describedBy(change())).toBe('Crema');
    expect(section()?.querySelector('img')?.getAttribute('src')).toBe('https://photos.test/crema');
    expect(sent('PUT /collections/dinners')).toEqual([]);

    // The chosen one comes first, also before it is saved.
    sheet = open();
    expect(options(sheet).map(({ textContent }) => textContent)).toEqual([
      'Crema',
      'Tarta de queso',
      'Pizza',
    ]);
    expect(options(sheet)[0]?.getAttribute('aria-current')).toBe('true');
    fireEvent.click(within(sheet).getByRole('button', { name: 'Cerrar' }));

    expect(await saves(sent)).toEqual({
      name: 'Cenas rápidas',
      description: 'Para los martes.',
      public: true,
      cover: 'crema',
    });
  });

  it('is not chosen by closing the sheet, nor by touching the one that it already has', async () => {
    const { sent } = openAt(EDIT, { [THEIRS]: json(PUBLIC), [COVERS]: json(PAGE), ...SAVED });
    await heading('Editar la colección');
    fireEvent.click(within(open()).getByRole('button', { name: 'Cerrar' }));
    fireEvent.click(within(open()).getByRole('button', { name: 'Tarta de queso' }));

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(change());
    expect(await saves(sent)).not.toHaveProperty('cover');
  });

  it('keeps the choice while the collection is private in the form', async () => {
    openAt(EDIT, { [THEIRS]: json(PUBLIC), [COVERS]: json(PAGE) });
    await heading('Editar la colección');
    fireEvent.click(within(open()).getByRole('button', { name: 'Pizza' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Privada' }));
    expect(section()).toBeNull();
    fireEvent.click(screen.getByRole('radio', { name: 'Pública' }));
    expect(describedBy(change())).toBe('Pizza');
  });

  it('says whose each one is when two have the same title', async () => {
    openAt(EDIT, {
      [THEIRS]: json(PUBLIC),
      [COVERS]: json({
        covers: [
          cover('uno', 'Croquetas', 'marta_cocina'),
          cover('dos', 'Croquetas', null),
          cover('tres', 'Pizza'),
        ],
        next: null,
      }),
    });
    await heading('Editar la colección');
    expect(
      within(open())
        .getAllByRole('button')
        .map(({ textContent }) => textContent),
    ).toEqual(['', 'Croquetas @marta_cocina', 'Croquetas Usuario eliminado', 'Pizza']);
  });

  it('brings more on request, and tries again when it cannot', async () => {
    const { answers } = openAt(EDIT, {
      [THEIRS]: json(PUBLIC),
      [COVERS]: json({ ...PAGE, next: '9' }),
      [`${COVERS}?after=9`]: offline,
    });
    await heading('Editar la colección');
    const sheet = open();
    fireEvent.click(within(sheet).getByRole('button', { name: 'Ver más' }));
    const retry = await within(sheet).findByRole('button', { name: 'Reintentar' });
    expect(options(sheet)).toHaveLength(3);
    answers[`${COVERS}?after=9`] = json({ covers: [cover('arroz', 'Arroz')], next: null });
    // As a press does, with the mouse or with the keyboard.
    retry.focus();
    fireEvent.click(retry);

    const arrived = await within(sheet).findByRole('button', { name: 'Arroz' });
    expect(document.activeElement).toBe(arrived);
    // Having the focus is not to choose it.
    expect(arrived.getAttribute('aria-current')).toBeNull();
    expect(options(sheet)).toHaveLength(4);
    expect(within(sheet).queryByRole('button', { name: 'Ver más' })).toBeNull();
  });

  it('waits for them before it shows the form, and asks again only for what failed', async () => {
    const { answers, sent } = openAt(EDIT, { [THEIRS]: json(PUBLIC), [COVERS]: offline });
    const retry = await screen.findByRole('button', { name: 'Reintentar' });
    expect(screen.queryByLabelText('Nombre')).toBeNull();
    answers[COVERS] = json(PAGE);
    fireEvent.click(retry);

    await heading('Editar la colección');
    expect(section()).not.toBeNull();
    expect(sent(THEIRS)).toHaveLength(1);
  });

  it('says that it is not there, and no failure before, when they answer first', async () => {
    let answerCollection: (response: Response) => void = () => undefined;
    const { sent } = openAt(EDIT, {
      [THEIRS]: () =>
        new Promise((resolve) => {
          answerCollection = resolve;
        }),
      [COVERS]: refusal('COLLECTION_NOT_FOUND', 404),
    });
    await waitFor(() => {
      expect(sent(COVERS)).toHaveLength(1);
    });
    // Time for the answer to reach the page.
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
    expect(screen.queryByRole('button', { name: 'Reintentar' })).toBeNull();

    answerCollection(await refusal('COLLECTION_NOT_FOUND', 404)(new Request('http://api.test')));
    expect(await heading('Colección no disponible')).toBeDefined();
  });
});
