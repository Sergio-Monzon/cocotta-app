import { ingredientKey } from '@cocotta/domain';
import { describe, expect, it } from 'vitest';

import { IngredientIndex } from '../../../src/recipes/application/ingredient-index.js';
import { curatedIngredients } from '../../support/curated-ingredients.js';

// How the search puts its results in order, with a list small enough to read. With the whole one, on
// Postgres, `ingredient-catalog.test.ts`.

function indexOf(list: Record<string, string[]>) {
  return new IngredientIndex(
    Object.entries(list).flatMap(([name, others]) =>
      [name, ...others].map((oneName) => ({
        id: name,
        name,
        oneName,
        key: ingredientKey(oneName),
        contains: [],
        mayContain: [],
      })),
    ),
  );
}

describe('IngredientIndex', () => {
  const index = indexOf({
    'Harina de trigo': ['harina'],
    'Trigo sarraceno': ['alforfón'],
    'Chorizo curado': [],
    'Salchicha china': ['chorizo chino'],
    Mantequilla: ['manteca de vaca'],
    'Manteca de cerdo': [],
  });
  const names = (text: string, limit = 10) =>
    index.search(ingredientKey(text), limit).map(({ name }) => name);

  it('goes from that very name to the ones that start with it, and to a later word', () => {
    expect(names('harina')).toEqual(['Harina de trigo']);
    expect(names('trigo')).toEqual(['Trigo sarraceno', 'Harina de trigo']);
  });

  it('puts what is called so before what is also called so', () => {
    expect(names('chorizo')).toEqual(['Chorizo curado', 'Salchicha china']);
    expect(names('manteca')).toEqual(['Manteca de cerdo', 'Mantequilla']);
  });

  it('says by which other name it found one, and nothing for its own', () => {
    expect(index.search('alforfon', 10)).toEqual([
      { name: 'Trigo sarraceno', matchedName: 'alforfón', contains: [], mayContain: [] },
    ]);
    expect(index.search('trigo sarraceno', 1)[0]?.matchedName).toBeNull();
  });

  it('forgives a typing mistake, and finds nothing for a text that is nothing like it', () => {
    expect(names('choriso')[0]).toBe('Chorizo curado');
    expect(names('arina de trigo')[0]).toBe('Harina de trigo');
    expect(names('xyzzy')).toEqual([]);
  });

  it('gives as many as it is asked for, each one once', () => {
    expect(names('c', 2)).toHaveLength(2);
    expect(new Set(names('c')).size).toBe(names('c').length);
  });

  // Anyone can search with the account of the README. The whole list, the longest text that the contract
  // takes, and a margin for a machine that is busy: it takes some milliseconds.
  it('takes no time with the whole list', async () => {
    const whole = new IngredientIndex(
      (await curatedIngredients()).flatMap(({ id, name, otherNames }) =>
        [name, ...otherNames].map((oneName) => ({
          id,
          name,
          oneName,
          key: ingredientKey(oneName),
          contains: [],
          mayContain: [],
        })),
      ),
    );
    const text = 'salsa de tomate con cebolla y pimiento verde de mi pueblo y un poco de ajo';
    whole.search(text, 10);
    const start = performance.now();
    for (let n = 0; n < 20; n += 1) whole.search(text, 10);
    expect((performance.now() - start) / 20).toBeLessThan(50);
  });
});
