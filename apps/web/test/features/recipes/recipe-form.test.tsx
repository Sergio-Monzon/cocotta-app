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
  sheet,
  write,
  writeInSheet,
} from './recipe-form-page';

// The form of a recipe (G2 § 16, rc7 to rc9), as a person uses it.

beforeEach(() => {
  localStorage.clear();
  clearSavedRecipe();
  vi.stubGlobal('scrollTo', vi.fn());
});

afterEach(() => {
  vi.unstubAllGlobals();
  window.history.replaceState(null, '', '/');
});

const TOTAL = '¿En cuánto tiempo está lista? (opcional)';
const COOKING = '¿Cuánto tiempo pasas cocinando? (opcional)';

/** The two fields of a time, by the question that they answer together. */
const timeFields = (question: string) => {
  const group = within(screen.getByRole('group', { name: question }));
  return {
    hours: group.getByLabelText<HTMLInputElement>('Horas'),
    minutes: group.getByLabelText<HTMLInputElement>('Minutos'),
  };
};

function writeTime(question: string, hours: string, minutes: string) {
  const fields = timeFields(question);
  fireEvent.change(fields.hours, { target: { value: hours } });
  fireEvent.change(fields.minutes, { target: { value: minutes } });
}

// The PO's words of 2026-12-22: filling the times in minutes is hard.
describe('the time of a recipe', () => {
  it('asks only for the whole time, and for the rest to whoever wants to say it', () => {
    openForm('/recipes/new');
    expect(timeFields(TOTAL).hours.value).toBe('');
    expect(screen.queryByRole('group', { name: COOKING })).toBeNull();

    press('Añadir cuánto pasas cocinando');

    expect(document.activeElement).toBe(timeFields(COOKING).hours);
    expect(screen.queryByRole('button', { name: 'Añadir cuánto pasas cocinando' })).toBeNull();
  });

  it('shows both of a recipe that has them, and keeps the second one while it is rewritten', async () => {
    openForm(`/recipes/${ID}/edit`);
    await screen.findByLabelText('Título');
    expect(timeFields(TOTAL)).toMatchObject({ hours: { value: '4' }, minutes: { value: '30' } });
    expect(timeFields(COOKING)).toMatchObject({ hours: { value: '1' }, minutes: { value: '15' } });

    writeTime(COOKING, '', '');

    expect(timeFields(COOKING).hours.value).toBe('');
  });

  it('says once what does not fit, and goes to the first time that is wrong', async () => {
    const { sent } = openForm('/recipes/new');
    write('Título', 'Croquetas');
    await addMilk();
    writeTime(TOTAL, '1', '');
    press('Añadir cuánto pasas cocinando');
    writeTime(COOKING, '2', '30');

    press('Guardar la receta');

    const group = within(screen.getByRole('group', { name: COOKING }));
    expect(group.getAllByText(/no puedes pasar más tiempo cocinando/)).toHaveLength(1);
    expect(document.activeElement).toBe(timeFields(COOKING).hours);
    expect(sent).toEqual([]);

    writeTime(TOTAL, 'x', '');
    press('Guardar la receta');
    expect(document.activeElement).toBe(timeFields(TOTAL).hours);
  });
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
    writeTime(TOTAL, '4', '30');
    press('Añadir cuánto pasas cocinando');
    writeTime(COOKING, '', '75');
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
          ingredients: [
            { name: 'leche', quantity: 0.5, unit: 'l', note: 'tibia', addedAllergens: [] },
          ],
          steps: ['Derrite.', 'Remueve.'],
          activeMinutes: 75,
          totalMinutes: 270,
          servings: 6,
          difficulty: 'hard',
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
    [
      'the account sends too many requests',
      json({ statusCode: 429, code: 'REQUESTS_TOO_FAST' }, 429),
      /vas muy rápido/,
      false,
    ],
    [
      'the account created 50 recipes in a day',
      json({ statusCode: 429, code: 'RECIPES_DAILY_FULL' }, 429),
      /ya has creado 50 recetas en las últimas 24 horas/,
      false,
    ],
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

  // D-RATELIMIT: the time on the clock of the device at which one more place frees, up to the minute.
  it.each([
    ['later today', '3570', /Podrás crear otra a partir de las 11:00\./],
    ['tomorrow', '83000', /Podrás crear otra mañana a partir de las 9:04\./],
    ['when the API does not say', undefined, /Podrás crear otra dentro de 24 horas como mucho\./],
  ] as const)('says when one more recipe can be created: %s', async (_, seconds, text) => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 22, 10, 0, 0));
    openForm('/recipes/new', {
      'POST /recipes': json(
        { statusCode: 429, code: 'RECIPES_DAILY_FULL' },
        429,
        seconds === undefined ? {} : { 'retry-after': seconds },
      ),
    });
    write('Título', 'Croquetas');
    await addMilk();

    press('Guardar la receta');

    expect(await screen.findByText(text)).toBeDefined();
    vi.useRealTimers();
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
          ingredients: SAVED.ingredients.map(({ name, quantity, unit, note }) => ({
            name,
            quantity,
            unit,
            note,
            addedAllergens: [],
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

describe('the allergens (D-ALLERGENLOCK and D-ALLERGENDOUBT)', () => {
  const TELL = 'Indicar alérgenos de pan candeal';
  const boxOf = (name: string) => within(sheet()).getByRole('checkbox', { name });
  /** The row of an allergen, with why the recipe has it. */
  const rowOf = (allergen: string) =>
    within(screen.getByRole('list', { name: 'Los llevan tus ingredientes' }))
      .getAllByRole('listitem')
      .map(({ textContent }) => textContent)
      .find((text) => text.startsWith(allergen));
  const add = async (text: string, option: RegExp) => {
    press('Añadir un ingrediente');
    await choose(text, option);
    fireEvent.click(inSheet('Añadir'));
  };
  /** The line that goes with the allergens, whole: its number is in bold, in an element of its own. */
  const summary = () =>
    screen
      .getAllByRole('status')
      .map(({ textContent }) => textContent)
      .find((text) => text.startsWith('Puede haber'));

  it('shows those of the ingredients with their reason, and asks nothing when all are known', async () => {
    openForm('/recipes/new');
    expect(screen.queryByRole('heading', { name: 'Alérgenos' })).toBeNull();
    await addMilk();

    expect(screen.getByText('Los llevan tus ingredientes')).toBeDefined();
    expect(screen.getByText('Por leche')).toBeDefined();
    expect(screen.getByText(/^Salen solos, según tus ingredientes\./)).toBeDefined();
    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(screen.queryByRole('button', { name: /alérgenos/ })).toBeNull();
    expect(summary()).toBeUndefined();

    press('Quitar leche');
    expect(screen.queryByText('Los llevan tus ingredientes')).toBeNull();
  });

  // D-INGALLERGENS: the PO wants to say them of each ingredient that Cocotta does not know.
  it('lets the person say which ones an unknown ingredient has, and says that they said it', async () => {
    const { sent } = openForm('/recipes/new');
    write('Título', 'Sopa');
    await addMilk();
    await add('pan candeal', /^Usar «pan candeal»/);
    expect(summary()).toBe(
      'Puede haber más alérgenos. 1 ingrediente no está en la lista de Cocotta.',
    );
    expect(screen.queryByText(/según tú/)).toBeNull();

    button(TELL).focus();
    press(TELL);
    const title = screen.getByRole('heading', { name: '¿Qué alérgenos lleva «pan candeal»?' });
    expect(document.activeElement).toBe(title);
    expect(within(sheet()).getAllByRole('checkbox')).toHaveLength(14);
    expect(within(sheet()).queryAllByRole('checkbox', { checked: true })).toEqual([]);
    expect(within(sheet()).getByText(/^Es opcional\. El aviso seguirá en la receta/)).toBeDefined();
    fireEvent.click(boxOf('sésamo'));
    fireEvent.click(boxOf('gluten'));
    fireEvent.click(boxOf('leche'));
    fireEvent.click(inSheet('Guardar'));

    expect(screen.queryByRole('dialog')).toBeNull();
    const change = button('Cambiar alérgenos de pan candeal');
    expect(document.activeElement).toBe(change);
    expect(screen.getByText('Lleva gluten, leche y sésamo, según tú')).toBeDefined();
    expect(screen.getByText('pan candeal: gluten, leche y sésamo').getAttribute('role')).toBe(
      'status',
    );
    expect(rowOf('gluten')).toBe('glutenPor pan candeal, según tú');
    expect(rowOf('leche')).toBe('lechePor lechePor pan candeal, según tú');
    // What they know adds to the recipe, and confirms nothing.
    expect(summary()).toContain('1 ingrediente');
    press('Guardar la receta');
    await waitFor(() => {
      expect(sent[0]?.body).toMatchObject({
        ingredients: [
          { name: 'leche', addedAllergens: [] },
          { name: 'pan candeal', addedAllergens: ['gluten', 'milk', 'sesame'] },
        ],
      });
    });
  });

  it('changes nothing when the person closes the sheet, and takes one out when they ask', async () => {
    openForm('/recipes/new');
    await add('pan candeal', /^Usar/);
    press(TELL);
    fireEvent.click(boxOf('gluten'));
    fireEvent.click(inSheet('Cerrar'));
    expect(screen.queryByText(/según tú/)).toBeNull();

    press(TELL);
    expect(within(sheet()).queryAllByRole('checkbox', { checked: true })).toEqual([]);
    fireEvent.click(boxOf('gluten'));
    fireEvent.click(inSheet('Guardar'));
    press('Cambiar alérgenos de pan candeal');
    expect(boxOf('gluten').getAttribute('aria-checked')).toBe('true');
    fireEvent.click(boxOf('gluten'));
    fireEvent.click(inSheet('Guardar'));

    expect(button(TELL)).toBeDefined();
    expect(screen.queryByText(/, según tú/)).toBeNull();
    expect(screen.getByText('pan candeal: No sabemos qué alérgenos lleva')).toBeDefined();
  });

  it('keeps them while the ingredient is still one that the list does not know', async () => {
    openForm('/recipes/new');
    await add('pan candeal', /^Usar/);
    press(TELL);
    fireEvent.click(boxOf('gluten'));
    fireEvent.click(inSheet('Guardar'));

    press('Cambiar pan candeal');
    fireEvent.click(inSheet('Elegir otro'));
    await choose('pan de candeal', /^Usar/);
    fireEvent.click(inSheet('Guardar'));
    expect(screen.getByText('Lleva gluten, según tú')).toBeDefined();

    // Cocotta knows the ones of the milk: nothing said of the bread is of it.
    press('Cambiar pan de candeal');
    fireEvent.click(inSheet('Elegir otro'));
    await choose('leche', /^Leche/);
    fireEvent.click(inSheet('Guardar'));
    expect(screen.queryByText(/según tú/)).toBeNull();
    expect(screen.queryByRole('button', { name: /alérgenos/ })).toBeNull();
  });

  // The list can learn an ingredient after its author said what it has: that stays, and can be put right.
  it('shows the ones said of an ingredient that the list knows now, and does not lose the focus', async () => {
    const [milk] = SAVED.ingredients;
    if (milk === undefined) throw new Error('No milk.');
    const recipe = { ...SAVED, ingredients: [{ ...milk, addedAllergens: ['nuts'] }] };
    openForm(`/recipes/${ID}/edit`, { [`GET /recipes/${ID}`]: json(recipe) });
    expect(await screen.findByText('Lleva frutos de cáscara, según tú')).toBeDefined();

    press('Cambiar alérgenos de leche');
    fireEvent.click(boxOf('frutos de cáscara'));
    fireEvent.click(inSheet('Guardar'));

    expect(screen.queryByRole('button', { name: /alérgenos de/ })).toBeNull();
    expect(document.activeElement).toBe(button('Cambiar leche'));
    // Cocotta still knows the ones that it has.
    expect(screen.getByText('leche: leche').getAttribute('role')).toBe('status');
  });

  it('says that none is declared when the list knows the ingredient, and it has none', async () => {
    const [milk] = SAVED.ingredients;
    if (milk === undefined) throw new Error('No milk.');
    const salt = { ...milk, name: 'sal', contains: [], addedAllergens: ['nuts'] };
    openForm(`/recipes/${ID}/edit`, {
      [`GET /recipes/${ID}`]: json({ ...SAVED, ingredients: [salt] }),
    });
    await screen.findByText('Lleva frutos de cáscara, según tú');

    press('Cambiar alérgenos de sal');
    fireEvent.click(boxOf('frutos de cáscara'));
    fireEvent.click(inSheet('Guardar'));

    expect(screen.getByText('sal: Sin alérgenos declarados')).toBeDefined();
  });

  // However many they are, one line: each ingredient says why in its own row.
  it('stays in one line with several, and says no «más» while none is declared', async () => {
    openForm('/recipes/new');
    await add('pan candeal', /^Usar/);
    expect(summary()).toBe('Puede haber alérgenos. 1 ingrediente no está en la lista de Cocotta.');
    await add('salsa', /^Usar/);
    await add('jamón', /^Jamón cocido/);

    expect(summary()).toBe(
      'Puede haber alérgenos. 2 ingredientes no están en la lista de Cocotta.',
    );
    expect(screen.getAllByText('No está en la lista de Cocotta')).toHaveLength(2);
    expect(screen.getByText('Mira la etiqueta: puede llevar leche o soja')).toBeDefined();
  });

  it('asks to read the label of what some brands have, and declares nothing for it', async () => {
    const { sent } = openForm('/recipes/new');
    write('Título', 'Croquetas');
    await add('jamón', /^Jamón cocido/);
    const label = 'Mira la etiqueta: puede llevar leche o soja';
    expect(screen.getByText(label)).toBeDefined();

    // It is of the brand that each person buys, so there is nothing to warn of or to mark.
    expect(summary()).toBeUndefined();
    expect(screen.queryByRole('button', { name: /alérgenos/ })).toBeNull();
    press('Guardar la receta');

    await waitFor(() => {
      expect(sent[0]?.body).toMatchObject({ ingredients: [{ addedAllergens: [] }] });
    });
  });

  // Whoever changes the milk has to know that the ham may have it too.
  it('asks to read the label also for what another ingredient surely has', async () => {
    openForm('/recipes/new');
    await addMilk();
    await add('jamón', /^Jamón cocido/);
    expect(screen.getByText('Mira la etiqueta: puede llevar leche o soja')).toBeDefined();
  });

  // The PO: they are of an ingredient that Cocotta does not know, and never of the whole recipe.
  it('has nowhere to add them to the whole recipe', async () => {
    openForm(`/recipes/${ID}/edit`);
    await screen.findByLabelText('Título');

    expect(summary()).toContain('Puede haber más alérgenos');
    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(button('Indicar alérgenos de pan')).toBeDefined();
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
