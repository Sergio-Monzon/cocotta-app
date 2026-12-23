import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import {
  parseRecipe,
  RECIPE_LIMITS,
  UNITS,
  type IngredientLine,
  type RecipeFields,
} from '../../src/recipe/recipe.js';

const LINE: IngredientLine = {
  name: 'leche',
  quantity: null,
  unit: null,
  note: '',
  addedAllergens: [],
};

function recipe(changes: Partial<RecipeFields> = {}): RecipeFields {
  return {
    title: 'Croquetas de jamón',
    ingredients: [LINE],
    steps: [],
    servings: null,
    activeMinutes: null,
    totalMinutes: null,
    difficulty: null,
    photoAlt: '',
    ...changes,
  };
}

const violations = (changes: Partial<RecipeFields>) => {
  const result = parseRecipe(recipe(changes));
  return result.ok ? [] : result.violations;
};
const line = (changes: Partial<IngredientLine>) => ({ ingredients: [{ ...LINE, ...changes }] });

describe('parseRecipe (UXP-1 and D-RECIPELIMITS)', () => {
  it('takes a recipe with only a title and an ingredient, saved halfway', () => {
    expect(parseRecipe(recipe())).toEqual({ ok: true, recipe: recipe() });
  });

  it('takes a whole recipe', () => {
    const whole = recipe({
      ingredients: [
        { ...LINE, quantity: 1, unit: 'l' },
        { ...LINE, name: 'preparado', quantity: 2, note: 'batido', addedAllergens: ['gluten'] },
        { ...LINE, name: 'sal', unit: 'to_taste' },
      ],
      steps: ['Derrite la mantequilla.', 'Añade la harina.'],
      servings: 6,
      activeMinutes: 75,
      totalMinutes: 270,
      difficulty: 'hard',
      photoAlt: 'Un plato con croquetas doradas',
    });
    expect(parseRecipe(whole)).toEqual({ ok: true, recipe: whole });
  });

  it('keeps the allergens that the author gives an ingredient once each, in the order of Annex II', () => {
    const result = parseRecipe(recipe(line({ addedAllergens: ['milk', 'gluten', 'milk'] })));
    expect(result).toMatchObject({
      ok: true,
      recipe: { ingredients: [{ addedAllergens: ['gluten', 'milk'] }] },
    });
  });

  it('names everything that is missing at once', () => {
    expect(violations({ title: ' ', ingredients: [] })).toEqual([
      { field: 'title', violation: 'missing' },
      { field: 'ingredients', violation: 'missing' },
    ]);
  });

  it('has the limits that the PO approved', () => {
    expect(RECIPE_LIMITS).toEqual({
      title: { min: 3, max: 80 },
      ingredients: 50,
      ingredientName: 80,
      ingredientNote: 100,
      quantity: 99_999,
      steps: 40,
      step: 1000,
      servings: 50,
      activeMinutes: 1440,
      totalMinutes: 10_080,
      photoAlt: 200,
    });
  });

  it.each([
    [2, 'too_short'],
    [3, null],
    [80, null],
    [81, 'too_long'],
  ])('a title of %i characters: %s', (length, violation) => {
    expect(violations({ title: 'ñ'.repeat(length) })).toEqual(
      violation === null ? [] : [{ field: 'title', violation }],
    );
  });

  it('counts an emoji as one character, not as two', () => {
    expect(violations({ title: '🍲'.repeat(80) })).toEqual([]);
    expect(violations({ title: '🍲🍲' })).toEqual([{ field: 'title', violation: 'too_short' }]);
  });

  it.each([
    [50, []],
    [51, [{ field: 'ingredients', violation: 'too_many' }]],
  ])('%i ingredients', (count, expected) => {
    expect(violations({ ingredients: Array.from({ length: count }, () => LINE) })).toEqual(
      expected,
    );
  });

  it.each([
    [40, []],
    [41, [{ field: 'steps', violation: 'too_many' }]],
  ])('%i steps', (count, expected) => {
    expect(violations({ steps: Array.from({ length: count }, () => 'Remueve.') })).toEqual(
      expected,
    );
  });

  it('says which step is too long', () => {
    expect(violations({ steps: ['a'.repeat(1000), 'a'.repeat(1001)] })).toEqual([
      { field: 'steps', index: 1, violation: 'too_long' },
    ]);
  });

  it.each([
    ['servings', 1, 50],
    ['activeMinutes', 1, 1440],
    ['totalMinutes', 1, 10_080],
  ] as const)('%s goes from %i to %i, in whole numbers', (field, min, max) => {
    for (const value of [min, max]) expect(violations({ [field]: value })).toEqual([]);
    for (const value of [min - 1, max + 1, 1.5, Number.NaN]) {
      expect(violations({ [field]: value })).toEqual([{ field, violation: 'out_of_range' }]);
    }
  });

  it('refuses a total time below the active one, and takes the same', () => {
    expect(violations({ activeMinutes: 30, totalMinutes: 29 })).toEqual([
      { field: 'totalMinutes', violation: 'less_than_active' },
    ]);
    expect(violations({ activeMinutes: 30, totalMinutes: 30 })).toEqual([]);
  });

  it('does not compare a time that is out of range', () => {
    expect(violations({ activeMinutes: 2000, totalMinutes: 1500 })).toEqual([
      { field: 'activeMinutes', violation: 'out_of_range' },
    ]);
  });

  it('takes 200 characters to describe the photo, and no more', () => {
    expect(violations({ photoAlt: 'a'.repeat(200) })).toEqual([]);
    expect(violations({ photoAlt: 'a'.repeat(201) })).toEqual([
      { field: 'photoAlt', violation: 'too_long' },
    ]);
  });
});

describe('parseRecipe, each ingredient (D-INGLINE)', () => {
  it('has the eleven units', () => {
    expect(UNITS).toEqual([
      'g',
      'kg',
      'ml',
      'l',
      'tablespoon',
      'teaspoon',
      'cup',
      'unit',
      'clove',
      'pinch',
      'to_taste',
    ]);
  });

  it.each([
    ['without a name', { name: ' ' }, 'name', 'missing'],
    ['with a name too long', { name: 'a'.repeat(81) }, 'name', 'too_long'],
    ['with a note too long', { note: 'a'.repeat(101) }, 'note', 'too_long'],
    ['with a quantity of 0', { quantity: 0 }, 'quantity', 'out_of_range'],
    ['with a negative quantity', { quantity: -1 }, 'quantity', 'out_of_range'],
    ['with a quantity too big', { quantity: 100_000 }, 'quantity', 'out_of_range'],
    ['with three decimals', { quantity: 0.125 }, 'quantity', 'out_of_range'],
    ['with no number', { quantity: Number.NaN }, 'quantity', 'out_of_range'],
    ['with a unit and no quantity', { unit: 'g' }, 'quantity', 'missing'],
    ['to taste and with a quantity', { unit: 'to_taste', quantity: 1 }, 'quantity', 'not_allowed'],
  ] as const)('refuses one %s, and says which', (_, changes, part, violation) => {
    expect(violations({ ingredients: [LINE, { ...LINE, ...changes }] })).toEqual([
      { field: 'ingredients', index: 1, part, violation },
    ]);
  });

  it.each([0.01, 0.1, 0.29, 0.5, 1.15, 33.33, 99_999])('takes the quantity %d', (quantity) => {
    expect(violations(line({ quantity }))).toEqual([]);
  });

  it('takes every quantity with two decimals at most', async () => {
    await fc.assert(
      fc.property(fc.integer({ min: 1, max: 9_999_900 }), (hundredths) => {
        expect(violations(line({ quantity: hundredths / 100 }))).toEqual([]);
      }),
    );
  });
});

describe('parseRecipe, the texts', () => {
  const texts = (changes: Partial<RecipeFields>) => {
    const result = parseRecipe(recipe(changes));
    if (!result.ok) throw new Error(JSON.stringify(result.violations));
    return result.recipe;
  };

  it('tidies the texts of one line: spaces, line breaks and control characters', () => {
    const tidy = texts({
      title: '  Croquetas\n de\u0000 jamón ',
      photoAlt: ' Un\tplato ',
      ...line({ name: ' harina  de trigo ', note: ' tamizada\r\n' }),
    });
    expect(tidy.title).toBe('Croquetas de jamón');
    expect(tidy.photoAlt).toBe('Un plato');
    expect(tidy.ingredients[0]).toMatchObject({ name: 'harina de trigo', note: 'tamizada' });
  });

  it('drops the characters that nobody sees, such as those of a text copied from a page', () => {
    const tidy = texts({
      title: '\ufeffCro\u00adque\u200btas\u200e',
      steps: ['Re\u00admueve.\u2060'],
      ...line({ name: 'le\u00adche' }),
    });
    expect(tidy.title).toBe('Croquetas');
    expect(tidy.steps).toEqual(['Remueve.']);
    expect(tidy.ingredients[0]?.name).toBe('leche');
  });

  it('keeps the joiner of an emoji, which is made of several', () => {
    expect(texts({ title: 'Sopa 👩\u200d🍳' }).title).toBe('Sopa 👩\u200d🍳');
  });

  it.each(['\u200b', '\u200d \u200d', '\ufe0f\u200d'])(
    'takes a text where nothing can be seen as an empty one',
    (nothing) => {
      expect(violations({ title: nothing })).toEqual([{ field: 'title', violation: 'missing' }]);
      expect(violations(line({ name: nothing }))).toMatchObject([
        { part: 'name', violation: 'missing' },
      ]);
      expect(texts({ steps: [nothing] }).steps).toEqual([]);
    },
  );

  it('tidies at once a text full of marks', { timeout: 2_000 }, () => {
    const hostile = `a${'\u0315'.repeat(40_000)}${'\u0300'.repeat(40_000)}`;
    expect(texts({ title: `Sopa ${hostile}` }).title).toBe(`Sopa a${'\u0315'.repeat(30)}`);
  });

  it('keeps the paragraphs of a step, with one empty line between them at most', () => {
    expect(texts({ steps: [' Derrite.\r\n\r\n\r\n\r\nRemueve\u0007.  \n'] }).steps).toEqual([
      'Derrite.\n\nRemueve.',
    ]);
  });

  it('drops the empty steps', () => {
    expect(texts({ steps: ['', 'Remueve.', ' \n '] }).steps).toEqual(['Remueve.']);
  });

  it('keeps the place of a step that is too long, also after an empty one', () => {
    expect(violations({ steps: ['', 'a'.repeat(1001)] })).toEqual([
      { field: 'steps', index: 1, violation: 'too_long' },
    ]);
  });

  it('writes the accents in one way, so the same title is the same text', () => {
    expect(texts({ title: 'Jamo\u0301n' }).title).toBe('Jamón');
  });

  it('leaves a tidy recipe as it is', async () => {
    await fc.assert(
      fc.property(
        fc.string({ unit: 'grapheme', minLength: 3, maxLength: 60 }),
        fc.array(fc.string({ unit: 'grapheme', maxLength: 60 }), { maxLength: 5 }),
        (title, steps) => {
          const once = parseRecipe(recipe({ title, steps }));
          if (once.ok) expect(parseRecipe(once.recipe)).toEqual(once);
        },
      ),
    );
  });
});
