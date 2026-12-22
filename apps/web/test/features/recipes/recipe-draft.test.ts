import type { RecipeResponse } from '@cocotta/contracts';
import { describe, expect, it } from 'vitest';

import {
  asWrittenInside,
  checkDraft,
  draftOf,
  emptyDraft,
  foundName,
  namedBy,
  newKey,
  quantityError,
  quantityOf,
  type DraftIngredient,
  type RecipeDraft,
} from '../../../src/features/recipes/recipe-draft';

const MILK: DraftIngredient = {
  key: 'milk',
  name: 'leche',
  quantity: 1,
  unit: 'l',
  note: '',
  linked: true,
  contains: ['milk'],
  mayContain: [],
};

const draft = (changes: Partial<RecipeDraft> = {}): RecipeDraft => ({
  ...emptyDraft(),
  title: 'Croquetas',
  ingredients: [MILK],
  ...changes,
});

const time = (hours: string, minutes: string) => ({ hours, minutes });

function errorsOf(changes: Partial<RecipeDraft>) {
  const checked = checkDraft(draft(changes));
  return checked.ok ? {} : checked.errors;
}

describe('checkDraft (UXP-1 and D-RECIPELIMITS)', () => {
  it('takes a recipe with only its title and an ingredient', () => {
    expect(checkDraft(draft())).toEqual({
      ok: true,
      request: {
        title: 'Croquetas',
        photoAlt: '',
        ingredients: [{ name: 'leche', quantity: 1, unit: 'l', note: '' }],
        steps: [],
        servings: null,
        activeMinutes: null,
        totalMinutes: null,
        difficulty: null,
        addedAllergens: [],
      },
    });
  });

  it('sends everything that is written, without the empty steps', () => {
    const checked = checkDraft(
      draft({
        steps: [
          { key: 'a', text: 'Remueve.' },
          { key: 'b', text: ' ' },
        ],
        activeTime: { hours: '1', minutes: '15' },
        // Seven days, all of them in one field and with the space of its thousands.
        totalTime: { hours: '', minutes: '10 080' },
        servings: ' 6 ',
        difficulty: 'hard',
        addedAllergens: ['celery'],
      }),
    );

    expect(checked).toMatchObject({
      ok: true,
      request: {
        steps: ['Remueve.'],
        activeMinutes: 75,
        totalMinutes: 10_080,
        servings: 6,
        difficulty: 'hard',
        addedAllergens: ['celery'],
      },
    });
  });

  it.each([
    [{ title: '' }, { title: 'receta.form.error.titulo' }],
    [{ title: 'ab' }, { title: 'receta.form.error.titulo.corto' }],
    [{ ingredients: [] }, { ingredients: 'receta.form.error.ingredientes' }],
    [{ activeTime: time('0', '0') }, { activeTime: 'receta.form.tiempo.activo.error' }],
    [{ activeTime: time('una', '') }, { activeTime: 'receta.form.tiempo.activo.error' }],
    [{ activeTime: time('24', '1') }, { activeTime: 'receta.form.tiempo.activo.error' }],
    [{ totalTime: time('1,5', '') }, { totalTime: 'receta.form.tiempo.total.error' }],
    [{ totalTime: time('1', 'x') }, { totalTime: 'receta.form.tiempo.total.error' }],
    [{ totalTime: time('168', '1') }, { totalTime: 'receta.form.tiempo.total.error' }],
    // Said under the second one, which is the last that the person wrote.
    [
      { activeTime: time('2', '30'), totalTime: time('1', '') },
      { activeTime: 'receta.form.tiempo.activo.error.mayor' },
    ],
    [{ servings: '2,5' }, { servings: 'receta.form.raciones.error' }],
  ] as const)('says what is wrong with %o', (changes, errors) => {
    expect(errorsOf(changes)).toEqual(errors);
  });

  // Nobody has to turn hours into minutes: any of the two fields will do.
  it.each([
    [time('', ''), null],
    [time('', '45'), 45],
    [time('', '90'), 90],
    [time('1', ''), 60],
    [time('1', '30'), 90],
    [time('0', '5'), 5],
    [time(' 4 ', ' 30 '), 270],
    [time('24', ''), 1_440],
    [time('168', '0'), 10_080],
  ])('reads %o as %s minutes', (totalTime, minutes) => {
    const checked = checkDraft(draft({ totalTime }));
    expect(checked).toMatchObject({ ok: true, request: { totalMinutes: minutes } });
  });

  it('says everything at once', () => {
    expect(Object.keys(errorsOf({ title: '', ingredients: [], servings: '0' }))).toEqual([
      'title',
      'ingredients',
      'servings',
    ]);
  });
});

describe('draftOf', () => {
  const saved: RecipeResponse = {
    id: '1',
    title: 'Croquetas',
    steps: ['Derrite.', 'Remueve.'],
    servings: 6,
    activeMinutes: 75,
    totalMinutes: 270,
    difficulty: 'hard',
    photoAlt: 'Un plato',
    addedAllergens: ['celery'],
    ingredients: [
      {
        name: 'leche',
        quantity: 0.5,
        unit: 'l',
        note: 'tibia',
        linked: true,
        contains: ['milk'],
        mayContain: [],
      },
    ],
    allergens: { status: 'declared', allergens: ['milk', 'celery'] },
    photo: null,
  };

  it('saves the same recipe when nothing changes', () => {
    const { title, steps, servings, activeMinutes, totalMinutes } = saved;
    const { difficulty, photoAlt, addedAllergens } = saved;

    expect(checkDraft(draftOf(saved))).toEqual({
      ok: true,
      request: {
        ...{ title, steps, servings, activeMinutes, totalMinutes },
        ...{ difficulty, photoAlt, addedAllergens },
        ingredients: [{ name: 'leche', quantity: 0.5, unit: 'l', note: 'tibia' }],
      },
    });
  });

  it.each([
    [75, 270, time('1', '15'), time('4', '30')],
    [null, 45, time('', ''), time('', '45')],
    [60, null, time('1', ''), time('', '')],
    [1_440, 10_080, time('24', ''), time('168', '')],
  ])(
    'writes %s and %s minutes in hours and minutes, and saves the same',
    (activeMinutes, totalMinutes, activeTime, totalTime) => {
      const written = draftOf({ ...saved, activeMinutes, totalMinutes });
      expect(written).toMatchObject({ activeTime, totalTime });
      expect(checkDraft(written)).toMatchObject({ request: { activeMinutes, totalMinutes } });
    },
  );

  it('gives each step a key of its own, and a first one to write in if there is none', () => {
    const { steps } = draftOf(saved);
    expect(new Set(steps.map(({ key }) => key)).size).toBe(2);
    expect(draftOf({ ...saved, steps: [] }).steps.map(({ text }) => text)).toEqual(['']);
  });

  // Nothing chosen is not the same as choosing to leave it out, and the saved recipe only has null.
  it('has no difficulty chosen when the recipe has none', () => {
    expect(draftOf({ ...saved, difficulty: null }).difficulty).toBeUndefined();
  });
});

describe('the quantity of an ingredient (D-INGLINE)', () => {
  it.each([
    ['', null],
    ['100', 100],
    ['0,5', 0.5],
    ['0.5', 0.5],
    [' 2 ', 2],
    // A point before three digits is of thousands in Spanish. After a 0 it can only be a decimal one.
    ['1.500', 1500],
    ['1.234,5', 1234.5],
    ['0.500', 0.5],
  ])('reads «%s»', (text, quantity) => {
    expect(quantityOf(text)).toBe(quantity);
  });

  it.each(['dos', '1/2', '-1', '1,2,3', '1e3', ','])('does not read «%s» as a number', (text) => {
    expect(quantityOf(text)).toBeNaN();
  });

  it.each([
    [100, 'g', undefined],
    [2, null, undefined],
    [null, null, undefined],
    [null, 'to_taste', undefined],
    [null, 'g', 'ingrediente.cantidad.error.falta'],
    [0, null, 'ingrediente.cantidad.error'],
    [0.123, 'kg', 'ingrediente.cantidad.error'],
    [100_000, 'g', 'ingrediente.cantidad.error'],
    [Number.NaN, null, 'ingrediente.cantidad.error'],
  ] as const)('checks %s %s with the rule of the domain', (quantity, unit, error) => {
    expect(quantityError(quantity, unit)).toBe(error);
  });
});

describe('the names of the list', () => {
  const AVOCADO = { name: 'Aguacate', matchedName: 'Palta', contains: [], mayContain: [] };
  const BUTTER = {
    name: 'Mantequilla',
    matchedName: null,
    contains: ['milk' as const],
    mayContain: [],
  };

  it('keeps the name with which the person found it, as inside a sentence', () => {
    expect(foundName(AVOCADO)).toBe('palta');
    expect(foundName(BUTTER)).toBe('mantequilla');
    expect(asWrittenInside('Queso de Burgos')).toBe('queso de Burgos');
    expect(asWrittenInside('Ñoquis')).toBe('ñoquis');
    expect(asWrittenInside('')).toBe('');
  });

  // D-ALLERGENLOCK: writing the name by hand does not hide what it has.
  it.each(['mantequilla', ' MANTEQUÍLLA ', 'mante\u00adquilla'])(
    'knows that «%s» names an ingredient of the list',
    (text) => {
      expect(namedBy(text, [AVOCADO, BUTTER])).toBe(BUTTER);
    },
  );

  it('names by the other name that was found, and by no other', () => {
    expect(namedBy('palta', [AVOCADO])).toBe(AVOCADO);
    expect(namedBy('aguacate', [AVOCADO])).toBeUndefined();
    expect(namedBy('manteca', [BUTTER])).toBeUndefined();
  });
});

it('never gives the same key twice', () => {
  expect(newKey()).not.toBe(newKey());
});
