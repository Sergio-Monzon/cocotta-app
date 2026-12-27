import { describe, expect, it, vi } from 'vitest';

import type { IngredientCatalog } from '../../../src/recipes/application/ports/ingredient-catalog.js';
import { SearchIngredients } from '../../../src/recipes/application/use-cases/search-ingredients.js';

const BUTTER = {
  name: 'Mantequilla',
  matchedName: null as string | null,
  contains: ['milk'],
  mayContain: [],
};

const named = (name: string, matchedName: string | null = null) => ({
  ...BUTTER,
  name,
  matchedName,
});

function catalog(found = [BUTTER]) {
  const search = vi.fn<IngredientCatalog['search']>().mockResolvedValue(found as never);
  return { search, useCase: new SearchIngredients({ search }) };
}

describe('SearchIngredients', () => {
  it('asks the list for ten ingredients by the key of the text (TEC-1)', async () => {
    const { search, useCase } = catalog();

    expect(await useCase.execute('  MANTEQUÍLLA ')).toEqual([BUTTER]);
    expect(search).toHaveBeenCalledExactlyOnceWith('mantequilla', 10);
  });

  // What the person wrote comes after them, and more than three would hide it (T6e).
  it('gives three at most when none has the text, and they only look like it', async () => {
    const found = ['Pan de semillas', 'Nuez', 'Nuez pacana', 'Aceite de nuez'].map((name) =>
      named(name),
    );

    expect(await catalog(found).useCase.execute('pan con nueces')).toEqual(found.slice(0, 3));
  });

  it.each([
    ['its own name', named('Pan de molde')],
    ['a later word of it', named('Barra de pan')],
    ['the other name by which it was found', named('Picatostes', 'cubos de PÁN')],
  ])('gives them all when one has the text in %s', async (_, one) => {
    const found = [one, named('Nuez'), named('Huevo'), named('Leche'), named('Apio')];

    expect(await catalog(found).useCase.execute('pan')).toEqual(found);
  });

  it('does not take for the text the end of another word', async () => {
    const found = [named('Champán'), named('Nuez'), named('Huevo'), named('Leche')];

    expect(await catalog(found).useCase.execute('pan')).toHaveLength(3);
  });

  it.each(['', '   ', '\u0301', '\u0000', '\u200b', '...'])(
    'asks nothing for a text with no letters',
    async (text) => {
      const { search, useCase } = catalog();

      expect(await useCase.execute(text)).toEqual([]);
      expect(search).not.toHaveBeenCalled();
    },
  );
});
