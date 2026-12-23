import { describe, expect, it } from 'vitest';

import {
  needsAllergenReview,
  publicationGaps,
  type Allergen,
  type ReviewedLine,
} from '../../src/index.js';

const line = (name: string, changes: Partial<ReviewedLine> = {}): ReviewedLine => ({
  name,
  note: '',
  addedAllergens: [],
  ...changes,
});

describe('what a recipe lacks to be published (UXP-2)', () => {
  it.each([
    ['nothing', { steps: ['Mezclar'], difficulty: 'easy' }, []],
    ['the steps', { steps: [], difficulty: 'easy' }, ['steps']],
    ['the difficulty', { steps: ['Mezclar'], difficulty: null }, ['difficulty']],
    ['both, in the order of the form', { steps: [], difficulty: null }, ['steps', 'difficulty']],
  ] as const)('is %s', (_, recipe, gaps) => {
    expect(publicationGaps(recipe)).toEqual(gaps);
  });
});

describe('when a public recipe asks for the allergens to be reviewed again (D-ALLERGENCHECK)', () => {
  const saved = [line('Leche'), line('preparado de la abuela', { addedAllergens: ['gluten'] })];

  it.each<[string, readonly ReviewedLine[]]>([
    ['an ingredient is added', [...saved, line('nueces')]],
    ['one is taken out', saved.slice(0, 1)],
    ['one is another', [line('Leche de soja'), ...saved.slice(1)]],
    [
      'a note is another, because it can name an ingredient',
      [line('Leche', { note: 'o nata' }), ...saved.slice(1)],
    ],
    ['an allergen is added', [line('Leche', { addedAllergens: ['nuts'] }), ...saved.slice(1)]],
    ['an allergen is taken out', [line('Leche'), line('preparado de la abuela')]],
    [
      'an allergen goes to another ingredient',
      [line('Leche', { addedAllergens: ['gluten'] }), line('preparado de la abuela')],
    ],
  ])('does when %s', (_, next) => {
    expect(needsAllergenReview(saved, next)).toBe(true);
  });

  it('does when one emoji takes the place of another', () => {
    expect(needsAllergenReview([line('🥚')], [line('🥜')])).toBe(true);
  });

  it.each<[string, readonly ReviewedLine[]]>([
    ['nothing changes', saved],
    ['the order changes', [...saved].reverse()],
    ['a name is the same one written another way', [line('LECHE'), ...saved.slice(1)]],
  ])('does not when %s', (_, next) => {
    expect(needsAllergenReview(saved, next)).toBe(false);
  });

  it('does not when the same allergens come in another order', () => {
    const both = (addedAllergens: Allergen[]) => [line('masa', { addedAllergens })];
    expect(needsAllergenReview(both(['gluten', 'milk']), both(['milk', 'gluten']))).toBe(false);
  });
});
