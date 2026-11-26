import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { parseAlias } from '../../src/alias/alias.js';
import { aliasKey } from '../../src/alias/alias-key.js';
import { RESERVED_ALIASES } from '../../src/alias/alias-lists.js';

// Sources: PO-21.2 and T0-29 (the reserved aliases, compared by their key), ADR-0013 § 2 (the rule
// order; «not available» is left to the caller, which asks the table of keys) and § 3 (the key).

/** The reserved aliases of PO-21.2, as T0-29 lists them. */
const RESERVED = [
  'anonimo',
  'anónimo',
  'usuario_eliminado',
  'eliminado',
  'cocotta',
  'moderacion',
  'soporte',
  'ayuda',
  'admin',
  'oficial',
  'equipo',
];
/** «anónimo» cannot be written, because «ó» is not an allowed character. */
const WRITABLE_RESERVED = RESERVED.filter((alias) => alias !== 'anónimo');

/** What a reader takes for «o», «l» and «m». */
const LOOKALIKES: ReadonlyMap<string, string> = new Map([
  ['o', '0'],
  ['l', '1'],
  ['m', 'rn'],
]);

/** Writes an alias in one of the ways a reader takes for it, swapping some of those characters. */
const lookalikeOf = (alias: string) =>
  fc.array(fc.boolean(), { minLength: alias.length, maxLength: alias.length }).chain((swaps) =>
    fc.constant(
      Array.from(alias, (character, index) => {
        if (swaps[index] !== true) return character;
        return LOOKALIKES.get(character) ?? character;
      }).join(''),
    ),
  );

describe('PO-21.2 and T0-29: the reserved aliases', () => {
  it('reserves exactly the list of T0-29, in NFC', () => {
    expect(RESERVED_ALIASES).toEqual(RESERVED);
    for (const alias of RESERVED_ALIASES) expect(alias.normalize('NFC')).toBe(alias);
  });

  it.each(WRITABLE_RESERVED)('rejects «%s» as reserved', (alias) => {
    expect(parseAlias(alias)).toEqual({ ok: false, violation: 'reserved' });
  });

  it.each([
    ['with a zero for an «o»', 'c0c0tta'],
    ['with «rn» for an «m»', 'adrnin'],
    ['with a one for an «l»', 'e1iminado'],
    ['in uppercase', 'SOPORTE'],
    ['in uppercase and with a zero', 'EQUIP0'],
    ['with all three at once', 'usuario_e1irninad0'],
  ])('rejects a variant %s', (_description, written) => {
    expect(parseAlias(written)).toEqual({ ok: false, violation: 'reserved' });
  });

  it('cannot reach «anónimo», whose «ó» no alias can have, and rejects it for its characters', () => {
    expect(parseAlias('anónimo')).toEqual({ ok: false, violation: 'invalid_characters' });
  });

  it('accepts another alias that only contains a reserved one (ADR-0013, «Consecuencias»)', () => {
    expect(parseAlias('cocotta_oficial')).toEqual({
      ok: true,
      alias: 'cocotta_oficial',
      key: 'cocotta_oficial',
    });
  });

  it('property: every way of writing a reserved alias that a reader takes for it is rejected', () => {
    fc.assert(
      fc.property(fc.constantFrom(...WRITABLE_RESERVED).chain(lookalikeOf), (written) => {
        expect(parseAlias(written)).toEqual({ ok: false, violation: 'reserved' });
      }),
    );
  });
});

describe('ADR-0013 § 2: the rules, in this order', () => {
  it.each([
    ['the characters before the reserved list', 'cocotta!', 'invalid_characters'],
    ['the length before the reserved list', `cocotta${'_'.repeat(20)}`, 'too_long'],
    ['the dots before the reserved list', '.cocotta', 'misplaced_dot'],
  ])('reports %s', (_description, written, violation) => {
    expect(parseAlias(written)).toEqual({ ok: false, violation });
  });

  it('returns the stored form and its key, and leaves «not available» to the caller', () => {
    expect(parseAlias('Marta_Cocina')).toEqual({
      ok: true,
      alias: 'marta_cocina',
      key: 'rnarta_cocina',
    });
  });

  it('property: the key of an accepted alias is the key of its stored form', () => {
    fc.assert(
      fc.property(
        fc.string({
          minLength: 3,
          maxLength: 24,
          unit: fc.constantFrom(...Array.from('abcdmnor01_ñMNO')),
        }),
        (written) => {
          const result = parseAlias(written);
          if (!result.ok) return;

          expect(result.key).toBe(aliasKey(result.alias));
        },
      ),
    );
  });
});
