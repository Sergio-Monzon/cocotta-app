import { describe, expect, it } from 'vitest';

import { recipeSearchWords } from '../../src/recipe/recipe-search.js';

// MKT-2: what a person writes to search, in the words that a recipe has to have.
describe('the words of a search of recipes', () => {
  it.each([
    ['calabaza', ['calabaza']],
    ['  Crema   CALABAZA ', ['crema', 'calabaza']],
    ['piñón', ['pinon']],
    ['pollo/arroz, tomate-frito', ['pollo', 'arroz', 'tomate', 'frito']],
    ['huevo Huevo', ['huevo']],
    ['7up', ['7up']],
  ])('takes %j apart, without accents, capitals or repeated ones', (text, words) => {
    expect(recipeSearchWords(text)).toEqual(words);
  });

  it('leaves out what only joins the others, so that «tarta con queso» finds «Tarta de queso»', () => {
    expect(recipeSearchWords('la tarta de queso con miel y nueces')).toEqual([
      'tarta',
      'queso',
      'miel',
      'nueces',
    ]);
  });

  // Apart, «sin azúcar» would find a recipe with sugar and with flour «sin gluten».
  it.each([
    ['sin azúcar', ['sin azucar']],
    ['tarta sin azúcar y con miel', ['tarta', 'sin azucar', 'miel']],
    ['pan sin gluten sin leche', ['pan', 'sin gluten', 'sin leche']],
    ['patatas sin la piel', ['patatas', 'sin la piel']],
    ['azúcar sin', ['azucar', 'sin']],
    ['sin la', ['sin']],
  ])('keeps «sin» with what it leaves out in %j', (text, words) => {
    expect(recipeSearchWords(text)).toEqual(words);
  });

  it('keeps «te», which is also «té» without its accent', () => {
    expect(recipeSearchWords('té con leche')).toEqual(['te', 'leche']);
  });

  it('keeps them when there is nothing else', () => {
    expect(recipeSearchWords('de la')).toEqual(['de', 'la']);
  });

  // Each one is a search of its own in the database, which anyone can ask for.
  it('takes the first ten, however long the text is', () => {
    expect(recipeSearchWords('una b c d e2 f g h i j k l')).toEqual([
      'b',
      'c',
      'd',
      'e2',
      'f',
      'g',
      'h',
      'i',
      'j',
      'k',
    ]);
  });

  it.each(['', '   ', '¿?!', '\u0000'])('has none in %j', (text) => {
    expect(recipeSearchWords(text)).toEqual([]);
  });
});
