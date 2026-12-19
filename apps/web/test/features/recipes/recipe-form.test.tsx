import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { clearSavedRecipe } from '../../../src/features/recipes/recipe-handover';
import { FROM_RECIPE_STATE, FROM_RECIPES_STATE } from '../../../src/features/recipes/recipe-routes';
import { CodedError } from '../../../src/shared/errors/coded-error';
import { CODES } from '../../../src/shared/errors/codes';
import {
  addMilk,
  button,
  choose,
  ID,
  inSheet,
  json,
  openForm,
  press,
  SAVED,
  write,
  writeInSheet,
} from './recipe-form-page';

// The form of a recipe (G2 § 16, rc7 to rc9), as a person uses it.

beforeEach(() => {
  clearSavedRecipe();
  vi.stubGlobal('scrollTo', vi.fn());
});

afterEach(() => {
  vi.unstubAllGlobals();
  window.history.replaceState(null, '', '/');
});

describe('a new recipe', () => {
  it('saves what is written and goes to its page, which says it', async () => {
    const { sent, location } = openForm('/recipes/new');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Nueva receta');
    write('Título', 'Croquetas');
    press('Añadir un ingrediente');
    await choose('leche', /^Leche/);
    writeInSheet('Cantidad (opcional)', '0,5');
    writeInSheet('Unidad', 'l');
    writeInSheet('Nota (opcional)', 'tibia');
    fireEvent.click(inSheet('Añadir'));
    expect(screen.queryByRole('dialog')).toBeNull();
    write('Paso 1', 'Derrite.');
    press('Añadir un paso');
    write('Paso 2', 'Remueve.');
    write('Activo, en minutos', '75');
    write('Total, en minutos', '270');
    write('Raciones', '6');
    fireEvent.click(screen.getByRole('radio', { name: 'Difícil' }));

    press('Guardar la receta');

    expect(await screen.findByText(/receta guardada\./)).toBeDefined();
    expect(location.history).toEqual([`/recipes/${ID}`]);
    expect(sent).toEqual([
      {
        key: 'POST /recipes',
        body: {
          title: 'Croquetas',
          photoAlt: '',
          ingredients: [{ name: 'leche', quantity: 0.5, unit: 'l', note: 'tibia' }],
          steps: ['Derrite.', 'Remueve.'],
          activeMinutes: 75,
          totalMinutes: 270,
          servings: 6,
          difficulty: 'hard',
          addedAllergens: [],
        },
      },
    ]);
  });

  it('starts with nothing chosen, and says nothing is wrong before saving it', () => {
    openForm('/recipes/new');

    for (const radio of screen.getAllByRole<HTMLInputElement>('radio')) {
      expect(radio.checked).toBe(false);
    }
    expect(screen.queryByText(/Error:/)).toBeNull();
    expect(screen.queryByText('Los llevan tus ingredientes')).toBeNull();
  });

  it('says everything that is missing, goes to the first of it and sends nothing', () => {
    const { sent } = openForm('/recipes/new');
    write('Raciones', '0');

    press('Guardar la receta');

    expect(document.activeElement).toBe(screen.getByLabelText('Título'));
    for (const text of [
      /escribe un título para guardar la receta/,
      /añade al menos un ingrediente para guardar la receta/,
      /escribe un número entre 1 y 50/,
      /revisa los campos marcados para guardar la receta/,
    ]) {
      expect(screen.getByText(text)).toBeDefined();
    }
    expect(sent).toEqual([]);

    // Each one goes as soon as it is right, and the focus stays where the person writes.
    screen.getByLabelText('Raciones').focus();
    write('Raciones', '4');
    expect(screen.queryByText(/escribe un número entre 1 y 50/)).toBeNull();
    expect(document.activeElement).toBe(screen.getByLabelText('Raciones'));
  });

  it('says one thing wrong also beside the button, and goes to the ingredients', () => {
    openForm('/recipes/new');
    write('Título', 'Croquetas');

    press('Guardar la receta');

    expect(screen.getAllByText(/añade al menos un ingrediente/)).toHaveLength(2);
    expect(document.activeElement).toBe(button('Añadir un ingrediente'));
  });

  it('saves once, says that it is doing it and keeps everything if it fails', async () => {
    let finish: (response: Response) => void = () => undefined;
    const { sent } = openForm('/recipes/new', {
      'POST /recipes': () => new Promise((resolve) => (finish = resolve)),
    });
    write('Título', 'Croquetas');
    await addMilk();
    press('Guardar la receta');

    expect(await screen.findByText(/guardando la receta…/)).toBeDefined();
    press('Guardar la receta');
    fireEvent.submit(screen.getByLabelText('Título'));
    await waitFor(() => {
      expect(sent).toHaveLength(1);
    });
    finish(Response.json({ statusCode: 503 }, { status: 503 }));

    expect(await screen.findByText(/algo ha fallado por nuestra parte/)).toBeDefined();
    expect(screen.getByLabelText<HTMLInputElement>('Título').value).toBe('Croquetas');
    expect(sent).toHaveLength(1);
  });

  it.each([
    ['there is no network', () => Promise.reject(new TypeError('x')), /sin conexión/, false],
    [
      'the API finds wrong what the form found right',
      json({ statusCode: 400, code: 'RECIPE_INVALID' }, 400),
      /algo ha fallado/,
      true,
    ],
    ['the answer is outside the contract', json({}), /algo ha fallado/, true],
  ] as const)('says it when %s', async (_, answer, text, isBug) => {
    const { reportError } = openForm('/recipes/new', { 'POST /recipes': answer });
    write('Título', 'Croquetas');
    await addMilk();

    press('Guardar la receta');

    expect(await screen.findByText(text)).toBeDefined();
    expect(reportError.mock.calls).toEqual(
      isBug ? [[new CodedError(CODES.API_CONTRACT_MISMATCH)]] : [],
    );
  });

  it('goes to «Mis recetas» without saving', () => {
    const { location, sent } = openForm('/recipes/new');
    press('Cancelar');
    expect(location.history).toEqual(['/recipes']);
    expect(sent).toEqual([]);
  });

  // ADR-0012: the history already has the screen that opened it.
  it('goes back in the history when «Mis recetas» opened it', () => {
    window.history.replaceState(FROM_RECIPES_STATE, '');
    const back = vi.spyOn(window.history, 'back').mockImplementation(() => undefined);
    const { location } = openForm('/recipes/new');

    press('Cancelar');

    expect(back).toHaveBeenCalledOnce();
    expect(location.history).toEqual(['/recipes/new']);
    back.mockRestore();
  });
});

describe('changing a recipe', () => {
  it('opens with what was saved, and saves the same if nothing changes', async () => {
    const { sent, location } = openForm(`/recipes/${ID}/edit`);
    expect((await screen.findByRole('heading', { level: 1 })).textContent).toBe('Editar la receta');
    expect(screen.getByRole<HTMLInputElement>('radio', { name: 'Difícil' }).checked).toBe(true);
    expect(screen.getByRole('checkbox', { name: 'apio' }).getAttribute('aria-checked')).toBe(
      'true',
    );

    press('Guardar la receta');

    await screen.findByText(/receta guardada\./);
    expect(location.history).toEqual([`/recipes/${ID}`]);
    expect(sent).toEqual([
      {
        key: `PUT /recipes/${ID}`,
        body: {
          title: SAVED.title,
          steps: SAVED.steps,
          servings: SAVED.servings,
          activeMinutes: SAVED.activeMinutes,
          totalMinutes: SAVED.totalMinutes,
          difficulty: SAVED.difficulty,
          // The form does not show it yet, and must not lose it.
          photoAlt: SAVED.photoAlt,
          addedAllergens: SAVED.addedAllergens,
          ingredients: SAVED.ingredients.map(({ name, quantity, unit, note }) => ({
            name,
            quantity,
            unit,
            note,
          })),
        },
      },
    ]);
  });

  it('goes back to the page that opened it once it is saved', async () => {
    window.history.replaceState(FROM_RECIPE_STATE, '');
    const back = vi.spyOn(window.history, 'back').mockImplementation(() => undefined);
    openForm(`/recipes/${ID}/edit`);
    await screen.findByRole('heading', { level: 1 });

    press('Guardar la receta');

    await waitFor(() => {
      expect(back).toHaveBeenCalledOnce();
    });
    back.mockRestore();
  });

  it('can leave out the difficulty that it had', async () => {
    const { sent } = openForm(`/recipes/${ID}/edit`);
    fireEvent.click(await screen.findByRole('radio', { name: 'Sin indicar' }));
    press('Guardar la receta');

    await waitFor(() => {
      expect(sent[0]?.body).toMatchObject({ difficulty: null });
    });
  });

  it('says that the recipe is not there when someone deleted it meanwhile', async () => {
    openForm(`/recipes/${ID}/edit`, {
      [`PUT /recipes/${ID}`]: json({ statusCode: 404, code: 'RECIPE_NOT_FOUND' }, 404),
    });
    await screen.findByLabelText('Título');
    press('Guardar la receta');
    expect(await screen.findByText('No encontramos esta receta')).toBeDefined();
  });

  it('tries again when the recipe could not load', async () => {
    let fails = true;
    openForm(`/recipes/${ID}/edit`, {
      [`GET /recipes/${ID}`]: (request) => (fails ? json({}, 500) : json(SAVED))(request),
    });
    await screen.findByText(/no hemos podido cargar la receta/);
    fails = false;
    press('Reintentar');
    expect(await screen.findByLabelText('Título')).toBeDefined();
  });

  it('goes to the recipe without saving', async () => {
    const { location, sent } = openForm(`/recipes/${ID}/edit`);
    await screen.findByLabelText('Título');
    press('Cancelar');
    expect(location.history).toEqual([`/recipes/${ID}`]);
    expect(sent).toEqual([]);
  });
});

describe('the allergens (D-ALLERGENLOCK)', () => {
  const others = () => within(screen.getByRole('group', { name: 'Añadir otros alérgenos' }));

  it('shows those of the ingredients with their reason, and not as something to uncheck', async () => {
    openForm('/recipes/new');
    await addMilk();

    expect(screen.getByText('Los llevan tus ingredientes')).toBeDefined();
    expect(screen.getByText('Por leche')).toBeDefined();
    press('Añadir otros alérgenos');
    expect(others().getAllByRole('checkbox')).toHaveLength(13);
    expect(others().queryByRole('checkbox', { name: 'leche' })).toBeNull();
    expect(document.activeElement).toBe(others().getAllByRole('checkbox')[0]);

    // They go with the ingredient that brought them, and with nothing else.
    press('Quitar leche');
    expect(screen.queryByText('Los llevan tus ingredientes')).toBeNull();
    expect(others().getAllByRole('checkbox')).toHaveLength(14);
  });

  it('warns to read the label of what some brands have, and declares nothing for it', async () => {
    const { sent } = openForm('/recipes/new');
    write('Título', 'Croquetas');
    press('Añadir un ingrediente');
    await choose('jamón', /^Jamón cocido/);
    fireEvent.click(inSheet('Añadir'));
    expect(
      screen.getByText(
        /mira la etiqueta de jamón york\. Según la marca, puede llevar leche o soja\./,
      ),
    ).toBeDefined();

    press('Añadir otros alérgenos');
    fireEvent.click(others().getByRole('checkbox', { name: 'soja' }));
    // Declared, it needs no label any more.
    expect(screen.getByText(/puede llevar leche\./)).toBeDefined();
    fireEvent.click(others().getByRole('checkbox', { name: 'apio' }));
    fireEvent.click(others().getByRole('checkbox', { name: 'soja' }));
    press('Guardar la receta');

    await waitFor(() => {
      expect(sent[0]?.body).toMatchObject({ addedAllergens: ['celery'] });
    });
  });

  it('says that nobody knows what an ingredient outside the list has', async () => {
    openForm(`/recipes/${ID}/edit`);

    expect(
      await screen.findByText(/«pan» no está en la lista de Cocotta, así que no sabemos qué lleva/),
    ).toBeDefined();
    expect(screen.queryByText(/«leche» no está/)).toBeNull();
  });
});

describe('the steps (rc8)', () => {
  const steps = () =>
    screen.getAllByLabelText<HTMLTextAreaElement>(/^Paso \d+$/).map(({ value }) => value);

  it('moves one, says where it is and keeps the focus on it', async () => {
    openForm(`/recipes/${ID}/edit`);
    await screen.findByLabelText('Título');
    expect(screen.queryByRole('button', { name: 'Subir el paso 1' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Bajar el paso 3' })).toBeNull();

    press('Bajar el paso 1');
    expect(steps()).toEqual(['Dos', 'Uno', 'Tres']);
    expect(screen.getByText(/el paso ahora es el 2\./)).toBeDefined();
    expect(document.activeElement).toBe(button('Bajar el paso 2'));

    // At the end there is nothing to go down to: the focus takes the other button of the same step.
    press('Bajar el paso 2');
    expect(steps()).toEqual(['Dos', 'Tres', 'Uno']);
    expect(document.activeElement).toBe(button('Subir el paso 3'));

    press('Subir el paso 3');
    expect(document.activeElement).toBe(button('Subir el paso 2'));
    press('Subir el paso 2');
    expect(steps()).toEqual(['Uno', 'Dos', 'Tres']);
    expect(document.activeElement).toBe(button('Bajar el paso 1'));
  });

  it('adds one to write in, and goes to the next one when one goes', async () => {
    openForm(`/recipes/${ID}/edit`);
    await screen.findByLabelText('Título');

    press('Añadir un paso');
    expect(document.activeElement).toBe(screen.getByLabelText('Paso 4'));

    press('Quitar el paso 2');
    expect(steps()).toEqual(['Uno', 'Tres', '']);
    expect(document.activeElement).toBe(screen.getByLabelText('Paso 2'));
    press('Quitar el paso 3');
    expect(document.activeElement).toBe(button('Añadir un paso'));
  });

  it('takes 40, and says why not one more', async () => {
    openForm(`/recipes/${ID}/edit`, {
      [`GET /recipes/${ID}`]: json({ ...SAVED, steps: Array.from({ length: 40 }, () => 'x') }),
    });
    await screen.findByLabelText('Título');

    press('Añadir un paso');

    expect(screen.getByText(/una receta admite 40 pasos como mucho/)).toBeDefined();
    expect(steps()).toHaveLength(40);
  });
});
