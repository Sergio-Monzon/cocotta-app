import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { emptyDraft } from '../../../src/features/recipes/recipe-draft';
import { clearRecipeNotice } from '../../../src/features/recipes/recipe-handover';
import { resumeState } from '../../../src/features/recipes/recipe-routes';
import {
  forgetAllUnsaved,
  forgetUnsaved,
  keepUnsaved,
  unsavedRecipes,
} from '../../../src/features/recipes/unsaved-recipes';
import { addMilk, ANA, ID, json, openForm, press, SAVED, write } from './recipe-form-page';

// What a person was writing and did not save (D-FORMRECOVERY; G2 § 16, rc3).

const STORAGE = `cocotta.recipes.unsaved.${ANA}`;
const draft = (title: string) => ({ ...emptyDraft(), title });
const unsaved = (key: string, title = key) => ({ key, recipeId: null, draft: draft(title) });
const titles = (account = ANA) => unsavedRecipes(account).map((recipe) => recipe.draft.title);

const GONE = json({ statusCode: 404, code: 'RECIPE_NOT_FOUND' }, 404);

beforeEach(() => {
  localStorage.clear();
  clearRecipeNotice();
  vi.stubGlobal('scrollTo', vi.fn());
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  window.history.replaceState(null, '', '/');
});

describe('the copy in the browser', () => {
  it('gives back what was kept, the last one first, with one copy of each', () => {
    keepUnsaved(ANA, unsaved('a', 'Arroz'));
    keepUnsaved(ANA, unsaved('b', 'Pan'));
    keepUnsaved(ANA, unsaved('a', 'Arroz con leche'));

    expect(titles()).toEqual(['Arroz con leche', 'Pan']);
  });

  // A copy of v0.4.0 has its times in minutes, as they were written. Losing it would lose the recipe.
  it('reads what a version with the times in minutes kept', () => {
    const old = (activeMinutes: string, totalMinutes: string) => ({
      ...unsaved(activeMinutes),
      // `undefined` leaves them out of the JSON, as that version did.
      draft: {
        ...draft('Croquetas'),
        ...{ activeTime: undefined, totalTime: undefined, activeMinutes, totalMinutes },
      },
    });
    localStorage.setItem(
      STORAGE,
      JSON.stringify({ recipes: [old('75', '270'), old('', 'un rato'), unsaved('new')] }),
    );

    expect(unsavedRecipes(ANA).map(({ draft: kept }) => [kept.activeTime, kept.totalTime])).toEqual(
      [
        [
          { hours: '1', minutes: '15' },
          { hours: '4', minutes: '30' },
        ],
        [
          { hours: '', minutes: '' },
          { hours: '', minutes: 'un rato' },
        ],
        [
          { hours: '', minutes: '' },
          { hours: '', minutes: '' },
        ],
      ],
    );
  });

  // Until v0.4.1, no ingredient had allergens of its own: they were all of the recipe.
  it('reads what a version without the allergens of each ingredient kept', () => {
    const line = { name: 'pan', quantity: null, unit: null, note: '', key: '1', linked: false };
    const ingredients = [{ ...line, contains: [], mayContain: [] }];
    const old = {
      ...unsaved('a'),
      draft: { ...draft('Sopa'), ingredients, addedAllergens: ['nuts'] },
    };
    localStorage.setItem(STORAGE, JSON.stringify({ recipes: [old] }));

    expect(unsavedRecipes(ANA)[0]?.draft).toMatchObject({
      ingredients: [{ name: 'pan', addedAllergens: ['nuts'] }],
    });
  });

  // Somebody else can sign in on the same device.
  it('gives nothing to another account, nor to nobody', () => {
    keepUnsaved(ANA, unsaved('a'));
    expect(unsavedRecipes('bea-uid')).toEqual([]);
    expect(unsavedRecipes(undefined)).toEqual([]);

    keepUnsaved(undefined, unsaved('b'));
    expect(titles()).toEqual(['a']);
    expect(titles('bea-uid')).toEqual([]);
  });

  // A tablet that a family shares: the session of one expires halfway, and another one writes meanwhile.
  it('never takes the place of what another account left, nor goes with it', () => {
    keepUnsaved(ANA, unsaved('a'));
    keepUnsaved('bea-uid', unsaved('b'));
    expect(titles()).toEqual(['a']);
    expect(titles('bea-uid')).toEqual(['b']);

    forgetAllUnsaved('bea-uid');
    expect(titles()).toEqual(['a']);
    expect(titles('bea-uid')).toEqual([]);
  });

  it('forgets one, and every one', () => {
    keepUnsaved(ANA, unsaved('a'));
    keepUnsaved(ANA, unsaved('b'));
    forgetUnsaved(undefined, 'a');
    forgetUnsaved(ANA, 'another');
    expect(titles()).toEqual(['b', 'a']);

    forgetUnsaved(ANA, 'b');
    expect(titles()).toEqual(['a']);
    forgetAllUnsaved(undefined);
    expect(titles()).toEqual(['a']);
    forgetAllUnsaved(ANA);
    expect(localStorage.length).toBe(0);
  });

  it('leaves nothing behind once the last one goes', () => {
    keepUnsaved(ANA, unsaved('a'));
    forgetUnsaved(ANA, 'a');
    expect(localStorage.length).toBe(0);
  });

  it('keeps ten at most', () => {
    for (let n = 1; n <= 12; n += 1) keepUnsaved(ANA, unsaved(String(n)));
    expect(titles()).toEqual(['12', '11', '10', '9', '8', '7', '6', '5', '4', '3']);
  });

  it.each(['no JSON', '{}', JSON.stringify({ recipes: [{ key: 'a' }] })])(
    'takes «%s», which it did not write, as nothing',
    (stored) => {
      localStorage.setItem(STORAGE, stored);
      expect(unsavedRecipes(ANA)).toEqual([]);
    },
  );

  // As with the storage full, or refused by the settings of the browser.
  it('never fails when the browser has no storage', () => {
    for (const method of ['getItem', 'setItem', 'removeItem'] as const) {
      vi.spyOn(Storage.prototype, method).mockImplementation(() => {
        throw new DOMException('refused');
      });
    }
    expect(() => {
      keepUnsaved(ANA, unsaved('a'));
      forgetAllUnsaved(ANA);
    }).not.toThrow();
    expect(unsavedRecipes(ANA)).toEqual([]);
  });

  // The keys of the page start again each time that it opens.
  it('gives its lines keys that nothing else of the page has', () => {
    const { steps } = draft('a');
    keepUnsaved(ANA, unsaved('a'));
    expect(unsavedRecipes(ANA)[0]?.draft.steps[0]?.key).not.toBe(steps[0]?.key);
  });
});

describe('the form', () => {
  it('keeps every change, also when the person leaves, and «Mis recetas» offers to go on', async () => {
    const { location } = openForm('/recipes/new');
    expect(localStorage.length).toBe(0);
    write('Título', 'Croquetas');
    await addMilk();
    act(() => {
      location.navigate('/recipes');
    });

    expect(await screen.findByText(/tienes una receta sin guardar, «Croquetas»\./)).toBeDefined();
    expect(screen.getByRole('link', { name: 'Seguir' }).getAttribute('href')).toBe('/recipes/new');
    expect(unsavedRecipes(ANA)[0]?.draft.ingredients).toMatchObject([{ name: 'leche' }]);
  });

  it('goes on with the one that «Seguir» names, and saves it once', async () => {
    keepUnsaved(ANA, unsaved('a', 'Croquetas'));
    keepUnsaved(ANA, unsaved('b', 'Pan'));
    window.history.replaceState(resumeState('a'), '');
    const { sent } = openForm('/recipes/new');
    expect(screen.getByLabelText<HTMLInputElement>('Título').value).toBe('Croquetas');

    await addMilk();
    press('Guardar como privada');

    await screen.findByText(/receta guardada\./);
    expect(sent.map(({ key }) => key)).toEqual(['POST /recipes']);
    expect(titles()).toEqual(['Pan']);
  });

  it('starts a new one from nothing, without losing the one that waits', () => {
    keepUnsaved(ANA, unsaved('a', 'Croquetas'));
    openForm('/recipes/new');
    expect(screen.getByLabelText<HTMLInputElement>('Título').value).toBe('');

    write('Título', 'Pan');

    expect(titles()).toEqual(['Pan', 'Croquetas']);
  });

  it('goes on with the changes of a saved recipe', async () => {
    keepUnsaved(ANA, { key: ID, recipeId: ID, draft: draft('Croquetas de boletus') });
    const { location } = openForm('/recipes');
    const link = await screen.findByRole('link', { name: 'Seguir' });
    expect(link.getAttribute('href')).toBe(`/recipes/${ID}/edit`);

    window.history.replaceState(resumeState(ID), '');
    act(() => {
      location.navigate(`/recipes/${ID}/edit`);
    });

    expect((await screen.findByLabelText<HTMLInputElement>('Título')).value).toBe(
      'Croquetas de boletus',
    );
    // «Mis recetas» opened it, so there is no page of the recipe to go back to: it takes its place.
    await addMilk();
    press('Guardar la receta');
    expect(await screen.findByText(/receta guardada\./)).toBeDefined();
    expect(location.history.at(-1)).toBe(`/recipes/${ID}`);
    expect(titles()).toEqual([]);
  });

  // The page was loaded again, or the session expired and the person came back to the same address: no
  // «Seguir» brought them here, and the next key that they press must not write over what they had.
  it('goes on by itself with the changes of a saved recipe, and says so', async () => {
    keepUnsaved(ANA, { key: ID, recipeId: ID, draft: draft('Croquetas de boletus') });
    openForm(`/recipes/${ID}/edit`);
    expect((await screen.findByLabelText<HTMLInputElement>('Título')).value).toBe(
      'Croquetas de boletus',
    );
    expect(screen.getByText(/estos cambios todavía no están guardados/)).toBeDefined();

    write('Título', 'Croquetas de boletus y jamón');
    expect(titles()).toEqual(['Croquetas de boletus y jamón']);
  });

  it('goes back to the saved one when the person does not want those changes', async () => {
    keepUnsaved(ANA, { key: ID, recipeId: ID, draft: draft('Croquetas de boletus') });
    openForm(`/recipes/${ID}/edit`);
    await screen.findByLabelText('Título');

    press('Descartar los cambios');

    expect(screen.getByLabelText<HTMLInputElement>('Título').value).toBe('Croquetas');
    expect(screen.queryByText(/todavía no están guardados/)).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1 }));
    expect(titles()).toEqual([]);
  });

  it('says nothing of it when there is nothing to go on with', async () => {
    openForm(`/recipes/${ID}/edit`);
    await screen.findByLabelText('Título');
    expect(screen.queryByText(/todavía no están guardados/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Descartar los cambios' })).toBeNull();
  });

  // Deleted from another device: what the person was writing is all that is left of it.
  it.each([
    ['opens', { [`GET /recipes/${ID}`]: GONE }],
    ['is saved', { [`PUT /recipes/${ID}`]: GONE }],
  ])('offers it as a new one when the recipe is gone as it %s', async (when, answers) => {
    keepUnsaved(ANA, { key: ID, recipeId: ID, draft: draft('Croquetas de boletus') });
    openForm(`/recipes/${ID}/edit`, answers);
    if (when === 'is saved') {
      await screen.findByLabelText('Título');
      await addMilk();
      press('Guardar la receta');
    }
    await screen.findByText('No encontramos esta receta');

    expect(unsavedRecipes(ANA)).toMatchObject([
      { recipeId: null, draft: { title: 'Croquetas de boletus' } },
    ]);
    expect(unsavedRecipes(ANA)[0]?.key).not.toBe(ID);
  });

  // Deleted here: the person does not want it, nor what they left halfway.
  it('goes with its recipe when the person deletes it', async () => {
    keepUnsaved(ANA, { key: ID, recipeId: ID, draft: draft('Croquetas de boletus') });
    keepUnsaved(ANA, unsaved('b', 'Pan'));
    openForm(`/recipes/${ID}`, {
      [`DELETE /recipes/${ID}`]: () => Promise.resolve(new Response(null, { status: 204 })),
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Borrar la receta' }));
    fireEvent.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', {
        name: 'Borrar la receta',
      }),
    );

    await screen.findByText(/sin guardar, «Pan»/);
    expect(titles()).toEqual(['Pan']);
  });

  // The API can take seconds to wake up, and the form stays open meanwhile.
  it('saves also what the person writes while it saves', async () => {
    const answers: ((response: Response) => void)[] = [];
    const { sent } = openForm('/recipes/new', {
      'POST /recipes': () => new Promise((resolve) => answers.push(resolve)),
    });
    write('Título', 'Croquetas');
    await addMilk();
    press('Guardar como privada');
    await waitFor(() => {
      expect(answers).toHaveLength(1);
    });
    write('Título', 'Croquetas de jamón');
    answers[0]?.(Response.json(SAVED, { status: 201 }));

    await screen.findByText(/receta guardada\./);
    expect(sent.map(({ key }) => key)).toEqual(['POST /recipes', `PUT /recipes/${ID}`]);
    expect(sent[1]?.body).toMatchObject({ title: 'Croquetas de jamón' });
    expect(titles()).toEqual([]);
  });

  it('keeps it as a change of the recipe when saving that fails', async () => {
    const answers: ((response: Response) => void)[] = [];
    openForm('/recipes/new', {
      'POST /recipes': () => new Promise((resolve) => answers.push(resolve)),
      [`PUT /recipes/${ID}`]: json({}, 503),
    });
    write('Título', 'Croquetas');
    await addMilk();
    press('Guardar como privada');
    await waitFor(() => {
      expect(answers).toHaveLength(1);
    });
    write('Título', 'Croquetas de jamón');
    answers[0]?.(Response.json(SAVED, { status: 201 }));

    await screen.findByText(/algo ha fallado/);
    expect(unsavedRecipes(ANA)).toMatchObject([
      { recipeId: ID, draft: { title: 'Croquetas de jamón' } },
    ]);
  });

  // Once only the photo is missing, what the person goes on with is the saved recipe.
  it('remembers that the recipe is already saved when only its photo failed', async () => {
    URL.createObjectURL = vi.fn(() => 'blob:x');
    URL.revokeObjectURL = vi.fn();
    openForm('/recipes/new', { [`PUT /recipes/${ID}/photo`]: json({}, 503) });
    write('Título', 'Croquetas');
    await addMilk();
    const field = document.querySelector<HTMLInputElement>('input[type="file"]');
    const file = new File(['x'], 'x.jpg', { type: 'image/jpeg' });
    fireEvent.change(field as HTMLInputElement, { target: { files: [file] } });
    press('Guardar como privada');
    await screen.findByText(/la foto no se ha podido subir/);
    expect(titles()).toEqual([]);

    write('Título', 'Croquetas de jamón');

    expect(unsavedRecipes(ANA)).toMatchObject([{ recipeId: ID }]);
  });

  it('keeps it when it could not be saved', async () => {
    openForm('/recipes/new', { 'POST /recipes': json({}, 503) });
    write('Título', 'Croquetas');
    await addMilk();
    press('Guardar como privada');
    await screen.findByText(/algo ha fallado/);
    expect(titles()).toEqual(['Croquetas']);
  });
});

describe('«Mis recetas» with one that was not saved (rc3)', () => {
  it('throws it away, offers the next one and keeps the focus on the page', async () => {
    keepUnsaved(ANA, unsaved('a', 'Croquetas'));
    keepUnsaved(ANA, unsaved('b', ''));
    openForm('/recipes');
    expect(screen.getByText(/tienes una receta sin guardar\./)).toBeDefined();
    // It does not say that there is none yet beside one that waits.
    await act(() => Promise.resolve());
    expect(screen.queryByText(/Todavía no has guardado/)).toBeNull();

    press('Descartarla');
    expect(screen.getByText(/sin guardar, «Croquetas»/)).toBeDefined();
    press('Descartarla');

    expect(screen.queryByText(/sin guardar/)).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1 }));
    expect(await screen.findByText(/Todavía no has guardado/)).toBeDefined();
    expect(titles()).toEqual([]);
  });

  it('shows nothing of it to another account', async () => {
    keepUnsaved(ANA, unsaved('a', 'Croquetas'));
    openForm(
      '/recipes',
      { 'GET /recipes': json({ recipes: [], next: null, total: 0 }) },
      'bea-uid',
    );
    await screen.findByText(/Todavía no has guardado/);
    expect(screen.queryByText(/sin guardar/)).toBeNull();
  });
});
