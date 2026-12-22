import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { ingredientKey } from '../../src/ingredient/ingredient-key.js';

describe('ingredientKey (TEC-1)', () => {
  it.each([
    ['Harina de trigo', 'harina de trigo'],
    ['  harina   DE\ttrigo ', 'harina de trigo'],
    ['Brócoli', 'brocoli'],
    ['bro\u0301coli', 'brocoli'],
    ['Piña', 'pina'],
    ['Ñoquis', 'noquis'],
  ])('gives «%s» the key «%s», so writing it by hand links it too', (name, key) => {
    expect(ingredientKey(name)).toBe(key);
  });

  // D-ALLERGENLOCK: each of these reads as «leche», so none of them can lose its milk.
  it.each([
    ['a soft hyphen, as recipe pages have', 'le\u00adche'],
    ['a zero-width space', 'le\u200bche'],
    ['a zero-width joiner', 'le\u200dche'],
    ['a word joiner', 'le\u2060che'],
    ['a mark of direction', '\u200eleche\u200f'],
    ['a byte order mark', 'le\ufeffche'],
    ['a control character', 'le\u0000che'],
    ['full-width letters', 'ＬＥＣＨＥ'],
    ['a comma after it', 'leche,'],
    ['punctuation around it', ' «Leche». '],
  ])('gives the key «leche» to the name with %s', (_, name) => {
    expect(ingredientKey(name)).toBe('leche');
  });

  it('reads a ligature, as a PDF has, as its letters', () => {
    expect(ingredientKey('\ufb01deos')).toBe('fideos');
  });

  it('keeps the punctuation inside a name', () => {
    expect(ingredientKey('leche (0,5 % de grasa) fría')).toBe('leche (0,5 % de grasa) fria');
  });

  it('keeps apart two different ingredients', () => {
    expect(ingredientKey('harina de maíz')).not.toBe(ingredientKey('harina de trigo'));
  });

  it('gives a key its own key', async () => {
    await fc.assert(
      fc.property(fc.string({ unit: 'grapheme' }), (name) => {
        expect(ingredientKey(ingredientKey(name))).toBe(ingredientKey(name));
      }),
    );
  });
});
