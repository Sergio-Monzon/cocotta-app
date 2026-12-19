import { describe, expect, it, vi } from 'vitest';

import type { IngredientCatalog } from '../../../src/recipes/application/ports/ingredient-catalog.js';
import { SearchIngredients } from '../../../src/recipes/application/use-cases/search-ingredients.js';

const BUTTER = { name: 'Mantequilla', matchedName: null, contains: ['milk'], mayContain: [] };

function catalog() {
  const search = vi.fn<IngredientCatalog['search']>().mockResolvedValue([BUTTER] as never);
  return { search, useCase: new SearchIngredients({ search }) };
}

describe('SearchIngredients', () => {
  it('asks the list for ten ingredients by the key of the text (TEC-1)', async () => {
    const { search, useCase } = catalog();

    expect(await useCase.execute('  MANTEQUÍLLA ')).toEqual([BUTTER]);
    expect(search).toHaveBeenCalledExactlyOnceWith('mantequilla', 10);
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
