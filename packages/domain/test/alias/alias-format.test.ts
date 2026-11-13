import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { ALIAS_MAX_LENGTH, parseAliasFormat } from '../../src/alias/alias-format.js';

// Sources: PO-15 (length), PO-21.2 and COM-1 in `Cocotta_Backlog_Historias_Ola_0.md` (format).
const STORED_CHARACTERS = Array.from('abcdefghijklmnñopqrstuvwxyz0123456789_.');
const WRITTEN_CHARACTERS = [...STORED_CHARACTERS, ...Array.from('ABCDEFGHIJKLMNÑOPQRSTUVWXYZ')];

const writtenAlias = (constraints: { minLength?: number; maxLength?: number }) =>
  fc.string({ ...constraints, unit: fc.constantFrom(...WRITTEN_CHARACTERS) });

describe('PO-15: at most 24 characters, not counting «@»', () => {
  it('publishes the maximum, so that the rejection can state it', () => {
    expect(ALIAS_MAX_LENGTH).toBe(24);
  });

  it('accepts an alias of exactly 24 characters', () => {
    const alias = 'a'.repeat(24);

    expect(parseAliasFormat(alias)).toEqual({ ok: true, alias });
  });

  it('rejects an alias of 25 characters as too long', () => {
    expect(parseAliasFormat('a'.repeat(25))).toEqual({ ok: false, violation: 'too_long' });
  });

  it('accepts the long alias used in the brand tests', () => {
    expect(parseAliasFormat('la_cocina_de_mi_abuela')).toEqual({
      ok: true,
      alias: 'la_cocina_de_mi_abuela',
    });
  });

  it('property: a written alias is accepted exactly when it has 1 to 24 characters', () => {
    fc.assert(
      fc.property(writtenAlias({ maxLength: 40 }), (written) => {
        const accepted = written.length >= 1 && written.length <= 24;

        expect(parseAliasFormat(written).ok).toBe(accepted);
      }),
    );
  });
});

describe('PO-21.2: stored in lowercase, converting only uppercase letters', () => {
  it('stores «Marta_Cocina» as «marta_cocina»', () => {
    expect(parseAliasFormat('Marta_Cocina')).toEqual({ ok: true, alias: 'marta_cocina' });
  });

  it('converts «I» to «i» without any locale', () => {
    expect(parseAliasFormat('INDIA')).toEqual({ ok: true, alias: 'india' });
  });

  it('converts «Ñ» to «ñ»', () => {
    expect(parseAliasFormat('\u00D1ORA')).toEqual({ ok: true, alias: '\u00F1ora' });
  });

  it('property: normalizing is idempotent', () => {
    fc.assert(
      fc.property(writtenAlias({ minLength: 1, maxLength: 24 }), (written) => {
        const first = parseAliasFormat(written);
        if (!first.ok) throw new Error(`«${written}» should have been accepted`);

        expect(parseAliasFormat(first.alias)).toEqual(first);
      }),
    );
  });

  it('property: upper and lower case spellings are the same alias', () => {
    fc.assert(
      fc.property(writtenAlias({ minLength: 1, maxLength: 24 }), (written) => {
        expect(parseAliasFormat(written.toUpperCase())).toEqual(
          parseAliasFormat(written.toLowerCase()),
        );
      }),
    );
  });
});

describe('PO-21.2: only a-z, ñ, 0-9, «_» and «.»', () => {
  it.each(STORED_CHARACTERS)('accepts «%s»', (character) => {
    expect(parseAliasFormat(character)).toEqual({ ok: true, alias: character });
  });

  it.each([
    ['a space', 'marta cocina'],
    ['a leading space, which is not trimmed', ' marta'],
    ['a trailing line feed', 'marta\n'],
    ['an accented letter', 'martá'],
    ['a decomposed «ñ»', 'n\u0303ora'],
    ['an emoji', 'marta🍲'],
    ['half of an emoji', 'marta\uD83C'],
    ['a zero-width space', 'marta\u200Bcocina'],
    ['a zero-width joiner', 'marta\u200Dcocina'],
    ['a soft hyphen', 'marta\u00ADcocina'],
    ['a byte order mark', '\uFEFFmarta'],
    ['a control character', 'marta\u0000'],
    ['a right-to-left override', 'marta\u202Ecocina'],
    ['a right-to-left mark', 'marta\u200Fcocina'],
    ['the «…» that would fake a cut', 'marta…'],
    ['a full-width lowercase «ｍ»', 'ｍarta'],
    ['a full-width uppercase «Ｍ»', 'Ｍarta'],
    ['a Kelvin sign, whose lowercase is «k»', '\u212Aarta'],
    ['a dotted capital «İ»', '\u0130nes'],
    ['the «@» shown in front of an alias', '@marta_cocina'],
    ['a hyphen', 'marta-cocina'],
  ])('rejects %s, as written', (_description, written) => {
    expect(parseAliasFormat(written)).toEqual({ ok: false, violation: 'invalid_characters' });
  });

  it('reports the characters first when an alias also is too long', () => {
    expect(parseAliasFormat(`${'a'.repeat(25)} `)).toEqual({
      ok: false,
      violation: 'invalid_characters',
    });
  });

  it('property: one character outside the allowed set rejects the whole alias', () => {
    const outsider = fc
      .string({ unit: 'binary', minLength: 1, maxLength: 1 })
      .filter((character) => !WRITTEN_CHARACTERS.includes(character));

    fc.assert(
      fc.property(
        writtenAlias({ maxLength: 10 }),
        outsider,
        writtenAlias({ maxLength: 10 }),
        (before, character, after) => {
          expect(parseAliasFormat(before + character + after)).toEqual({
            ok: false,
            violation: 'invalid_characters',
          });
        },
      ),
    );
  });

  it('property: whatever is written, an accepted alias holds only stored characters', () => {
    fc.assert(
      fc.property(
        fc.oneof(fc.string({ unit: 'binary' }), writtenAlias({ maxLength: 40 })),
        (written) => {
          const result = parseAliasFormat(written);
          if (!result.ok) return;

          expect(result.alias.length).toBeLessThanOrEqual(24);
          expect(Array.from(result.alias).every((c) => STORED_CHARACTERS.includes(c))).toBe(true);
        },
      ),
    );
  });
});

describe('An alias cannot be empty', () => {
  it('rejects the empty string', () => {
    expect(parseAliasFormat('')).toEqual({ ok: false, violation: 'empty' });
  });
});
