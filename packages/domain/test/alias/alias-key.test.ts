import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { aliasKey, OWN_CONFUSABLES, skeleton } from '../../src/alias/alias-key.js';

// Sources: COM-1 and PO-21.2 (the key is the UTS #39 skeleton of the stored alias, in which «rn»
// is «m», plus our own confusables where the table lacks one), and ADR-0013 § 3.

/** The equivalences that the key has to make, from the pinned prototypes and our own confusables. */
const sameAsTheReader = (alias: string) =>
  alias.normalize('NFD').replaceAll('m', 'rn').replaceAll('0', 'o').replaceAll('1', 'l');

/** Stored aliases built mostly from the characters that the key turns into others. */
const confusableAlias = fc.string({
  minLength: 1,
  maxLength: 12,
  unit: fc.constantFrom('m', 'r', 'n', 'ñ', 'o', '0', 'l', '1', 'i', 'a', '_', '.'),
});

/** What a reader takes for each of these characters. */
const LOOKALIKES: ReadonlyMap<string, string> = new Map([
  ['m', 'rn'],
  ['o', '0'],
  ['0', 'o'],
  ['l', '1'],
  ['1', 'l'],
]);

/** An alias and the same alias with some of its characters written as a reader takes them. */
const aliasAndLookalike = confusableAlias.chain((alias) =>
  fc.array(fc.boolean(), { minLength: alias.length, maxLength: alias.length }).map((swaps) => {
    const lookalike = Array.from(alias, (character, index) =>
      swaps[index] === true ? (LOOKALIKES.get(character) ?? character) : character,
    ).join('');
    return [alias, lookalike] as const;
  }),
);

describe('COM-1: «rn» and «m» are the same alias', () => {
  it('gives «marta» and «rnarta» the same key', () => {
    expect(aliasKey('rnarta')).toBe(aliasKey('marta'));
  });

  it('gives «m» the prototype «rn» of the table, so the key holds no «m»', () => {
    expect(aliasKey('marta_cocina')).toBe('rnarta_cocina');
  });
});

describe('UTS #39 18.0.0: «1» and «l» are the same alias', () => {
  it('gives «lola» and «1ola» the same key', () => {
    expect(aliasKey('1ola')).toBe(aliasKey('lola'));
  });
});

describe('ADR-0013 § 3: our own confusables, where the table falls short of COM-1', () => {
  it('has exactly one: the table gives «0» an uppercase «O», and stored aliases are lowercase', () => {
    expect([...OWN_CONFUSABLES]).toEqual([['O', 'o']]);
    expect(skeleton('0')).toBe('O');
  });

  it('gives «c0cotta» and «cocotta» the same key', () => {
    expect(aliasKey('c0cotta')).toBe(aliasKey('cocotta'));
  });
});

describe('ADR-0013: what the key keeps apart', () => {
  it('keeps the tilde, so «peña» and «pena» are two aliases', () => {
    expect(aliasKey('pe\u00F1a')).not.toBe(aliasKey('pena'));
  });

  it.each([
    ['«_» and «.»', 'marta_cocina', 'marta.cocina'],
    ['«i» and «l»', 'lola', 'iola'],
    ['«vv» and «w»', 'vvaldo', 'waldo'],
    ['«cl» and «d»', 'clara', 'dara'],
  ])('keeps %s apart, as the table does', (_description, one, other) => {
    expect(aliasKey(one)).not.toBe(aliasKey(other));
  });

  it('property: two stored aliases share a key exactly when a reader could take one for the other', async () => {
    await fc.assert(
      fc.property(confusableAlias, confusableAlias, (one, other) => {
        expect(aliasKey(one) === aliasKey(other)).toBe(
          sameAsTheReader(one) === sameAsTheReader(other),
        );
      }),
    );
  });

  it('property: writing some characters as a reader takes them keeps the key', async () => {
    await fc.assert(
      fc.property(aliasAndLookalike, ([alias, lookalike]) => {
        expect(aliasKey(lookalike)).toBe(aliasKey(alias));
      }),
    );
  });

  it('property: the key of a key is the same key', async () => {
    await fc.assert(
      fc.property(confusableAlias, (alias) => {
        expect(aliasKey(aliasKey(alias))).toBe(aliasKey(alias));
      }),
    );
  });
});

describe('UTS #39: the skeleton, step by step', () => {
  it('decomposes first, so an «ñ» meets the table as «n» and its tilde', () => {
    expect(skeleton('\u00F1')).toBe('n\u0303');
  });

  it('drops the characters with the Default_Ignorable_Code_Point property', () => {
    expect(skeleton('a\u200Bb\u00ADc')).toBe('abc');
  });

  it.each([
    ['an uppercase letter', 'A'],
    ['a full-width letter', 'ｍ'],
    ['a Cyrillic «\u0430»', '\u0430'],
  ])('refuses %s, whose prototype the domain does not keep (ADR-0013 § 4)', (_d, text) => {
    expect(() => skeleton(text)).toThrow(RangeError);
  });
});
