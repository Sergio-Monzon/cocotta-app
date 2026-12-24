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

  // «sin azúcar» would find what has sugar, and «té» is «te» without its accent.
  it.each([
    ['sin azúcar', ['sin', 'azucar']],
    ['té', ['te']],
  ])('keeps the short words that change what %j means', (text, words) => {
    expect(recipeSearchWords(text)).toEqual(words);
  });

  it('keeps them when there is nothing else', () => {
    expect(recipeSearchWords('de la')).toEqual(['de', 'la']);
  });

  // Each one is a search of its own in the database, which anyone can ask for.
  it('takes the first eight, however long the text is', () => {
    expect(recipeSearchWords('una b c d e2 f g h i j')).toEqual([
      'b',
      'c',
      'd',
      'e2',
      'f',
      'g',
      'h',
      'i',
    ]);
  });

  it.each(['', '   ', '¿?!', '\u0000'])('has none in %j', (text) => {
    expect(recipeSearchWords(text)).toEqual([]);
  });
});
