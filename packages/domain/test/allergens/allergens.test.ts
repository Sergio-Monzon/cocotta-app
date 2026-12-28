import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import {
  allergenReasons,
  ALLERGENS,
  declareAllergens,
  giveToUnknown,
  type Allergen,
} from '../../src/allergens/allergens.js';

const allergen = fc.constantFrom(...ALLERGENS);
const some = fc.array(allergen, { maxLength: 6 });
const ingredients = fc.array(some, { maxLength: 8 });

/** The declared allergens as a set, empty when nothing is declared. */
function declared(fromIngredients: readonly (readonly Allergen[])[], added: readonly Allergen[]) {
  const declaration = declareAllergens({ fromIngredients, added });
  return new Set(declaration.status === 'declared' ? declaration.allergens : []);
}

describe('ALLERGENS', () => {
  it('are the 14 of Annex II of Regulation (EU) 1169/2011, in its order', () => {
    expect(ALLERGENS).toEqual([
      'gluten',
      'crustaceans',
      'eggs',
      'fish',
      'peanuts',
      'soybeans',
      'milk',
      'nuts',
      'celery',
      'mustard',
      'sesame',
      'sulphites',
      'lupin',
      'molluscs',
    ]);
  });
});

describe('declareAllergens (D-ALLERGENLOCK)', () => {
  it('declares those of the ingredients and those that the author adds, in the order of Annex II', () => {
    expect(
      declareAllergens({ fromIngredients: [['milk'], [], ['gluten', 'milk']], added: ['celery'] }),
    ).toEqual({ status: 'declared', allergens: ['gluten', 'milk', 'celery'] });
  });

  it('says that nothing is declared, never that there are none', () => {
    expect(declareAllergens({ fromIngredients: [[], []], added: [] })).toEqual({
      status: 'not_declared',
    });
  });

  it('never loses an allergen of an ingredient, whatever the author adds', async () => {
    await fc.assert(
      fc.property(ingredients, some, (fromIngredients, added) => {
        const all = declared(fromIngredients, added);
        expect(fromIngredients.flat().every((one) => all.has(one))).toBe(true);
      }),
    );
  });

  it('never loses an allergen that the author adds, whatever the ingredients', async () => {
    await fc.assert(
      fc.property(ingredients, some, (fromIngredients, added) => {
        const all = declared(fromIngredients, added);
        expect(added.every((one) => all.has(one))).toBe(true);
      }),
    );
  });

  it('never makes one up', async () => {
    await fc.assert(
      fc.property(ingredients, some, (fromIngredients, added) => {
        const known = new Set([...fromIngredients.flat(), ...added]);
        expect([...declared(fromIngredients, added)].every((one) => known.has(one))).toBe(true);
      }),
    );
  });

  it('only grows when an ingredient comes in', async () => {
    await fc.assert(
      fc.property(ingredients, some, some, (fromIngredients, one, added) => {
        const before = declared(fromIngredients, added);
        const after = declared([...fromIngredients, one], added);
        expect([...before].every((each) => after.has(each))).toBe(true);
      }),
    );
  });

  it('takes with an ingredient only what no other one and no author declares', () => {
    const milkAndWheat = [['milk'], ['gluten', 'milk']] as const;
    expect([...declared([milkAndWheat[0]], [])]).toEqual(['milk']);
    expect([...declared([milkAndWheat[0]], ['gluten'])]).toEqual(['gluten', 'milk']);
  });

  it('names each allergen once, whatever the order and the repetitions', async () => {
    await fc.assert(
      fc.property(ingredients, some, (fromIngredients, added) => {
        const declaration = declareAllergens({ fromIngredients, added });
        const reversed = declareAllergens({
          fromIngredients: fromIngredients.toReversed(),
          added: added.toReversed(),
        });
        expect(reversed).toEqual(declaration);
        if (declaration.status === 'declared') {
          expect(declaration.allergens).toEqual(
            ALLERGENS.filter((one) => declaration.allergens.includes(one)),
          );
        }
      }),
    );
  });
});

describe('allergenReasons (rc9)', () => {
  it('gives the ingredients that bring each allergen, in the order of the recipe', () => {
    expect(
      allergenReasons([
        { name: 'leche', contains: ['milk'] },
        { name: 'harina de trigo', contains: ['gluten'] },
        { name: 'laurel', contains: [] },
        { name: 'mantequilla', contains: ['milk'] },
      ]),
    ).toEqual([
      { allergen: 'gluten', ingredients: ['harina de trigo'] },
      { allergen: 'milk', ingredients: ['leche', 'mantequilla'] },
    ]);
  });

  it('names an ingredient once, also when the recipe lists it twice', () => {
    expect(
      allergenReasons([
        { name: 'leche', contains: ['milk'] },
        { name: 'leche', contains: ['milk'] },
      ]),
    ).toEqual([{ allergen: 'milk', ingredients: ['leche'] }]);
  });
});

// D-INGALLERGENS (ADR-0018 § 3): a recipe has no allergens of its own any more.
describe('giveToUnknown', () => {
  const milk = { name: 'leche', linked: true, addedAllergens: [] };
  const bread = { name: 'pan', linked: false, addedAllergens: ['nuts', 'gluten'] } as const;
  const sauce = { name: 'salsa', linked: false, addedAllergens: [] };

  it('gives them to every ingredient out of the list, once each and in the order of Annex II', () => {
    expect(giveToUnknown([milk, bread, sauce], ['celery', 'nuts'])).toEqual([
      milk,
      { ...bread, addedAllergens: ['gluten', 'nuts', 'celery'] },
      { ...sauce, addedAllergens: ['nuts', 'celery'] },
    ]);
  });

  it('gives none to the ones of the list, whose allergens Cocotta knows', () => {
    expect(giveToUnknown([milk], ['celery'])).toEqual([milk]);
  });
});
