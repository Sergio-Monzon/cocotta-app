import fc from 'fast-check';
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

  it('keeps apart two different ingredients', () => {
    expect(ingredientKey('harina de maíz')).not.toBe(ingredientKey('harina de trigo'));
  });

  it('gives a key its own key', () => {
    fc.assert(
      fc.property(fc.string({ unit: 'grapheme' }), (name) => {
        expect(ingredientKey(ingredientKey(name))).toBe(ingredientKey(name));
      }),
    );
  });
});
