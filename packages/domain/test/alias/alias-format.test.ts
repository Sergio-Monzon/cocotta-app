import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { ALIAS_CHARACTERS } from '../../src/alias/alias-lists.js';
import {
  ALIAS_MAX_LENGTH,
  ALIAS_MIN_LENGTH,
  parseAliasFormat,
} from '../../src/alias/alias-format.js';

// Sources: PO-15 (length), PO-21.2 and COM-1 in `Cocotta_Backlog_Historias_Ola_0.md` (format),
// D-ALIASLEN (at least 3, and the dots) and ADR-0013 § 1 and § 2 (NFC first, and the rule order).
const STORED_CHARACTERS = Array.from('abcdefghijklmnñopqrstuvwxyz0123456789_.');
const WRITTEN_CHARACTERS = [...STORED_CHARACTERS, ...Array.from('ABCDEFGHIJKLMNÑOPQRSTUVWXYZ')];
const WITHOUT_DOTS = WRITTEN_CHARACTERS.filter((character) => character !== '.');

const writtenAlias = (constraints: { minLength?: number; maxLength?: number }) =>
  fc.string({ ...constraints, unit: fc.constantFrom(...WRITTEN_CHARACTERS) });
const aliasWithoutDots = (constraints: { minLength?: number; maxLength?: number }) =>
  fc.string({ ...constraints, unit: fc.constantFrom(...WITHOUT_DOTS) });

/** The check of `accounts_alias_form` in the migration of the accounts (T3), written again here. */
const fitsTheTable = (alias: string) =>
  /^[a-z0-9_.ñ]{3,24}$/u.test(alias) &&
  !/(^\.|\.\.|\.$)/u.test(alias) &&
  alias === alias.normalize('NFC');

describe('PO-21.2: the 39 characters of a stored alias', () => {
  it('publishes exactly a-z, ñ, 0-9, «_» and «.», in NFC', () => {
    expect(Array.from(ALIAS_CHARACTERS)).toEqual(STORED_CHARACTERS);
    expect(ALIAS_CHARACTERS.normalize('NFC')).toBe(ALIAS_CHARACTERS);
  });
});

describe('PO-15 and D-ALIASLEN: from 3 to 24 characters, not counting «@»', () => {
  it('publishes the minimum and the maximum, so that each rejection can state its own', () => {
    expect(ALIAS_MIN_LENGTH).toBe(3);
    expect(ALIAS_MAX_LENGTH).toBe(24);
  });

  it('accepts an alias of exactly 24 characters', () => {
    const alias = 'a'.repeat(24);

    expect(parseAliasFormat(alias)).toEqual({ ok: true, alias });
  });

  it('rejects an alias of 25 characters as too long', () => {
    expect(parseAliasFormat('a'.repeat(25))).toEqual({ ok: false, violation: 'too_long' });
  });

  it('accepts an alias of exactly 3 characters', () => {
    expect(parseAliasFormat('ana')).toEqual({ ok: true, alias: 'ana' });
  });

  it.each([
    ['the empty alias', ''],
    ['one character', 'a'],
    ['two characters', 'al'],
  ])('rejects %s as too short', (_description, written) => {
    expect(parseAliasFormat(written)).toEqual({ ok: false, violation: 'too_short' });
  });

  it('accepts the long alias used in the brand tests', () => {
    expect(parseAliasFormat('la_cocina_de_mi_abuela')).toEqual({
      ok: true,
      alias: 'la_cocina_de_mi_abuela',
    });
  });

  it('counts a decomposed «ñ» as the one character it is', () => {
    const written = `${'a'.repeat(23)}n\u0303`;

    expect(parseAliasFormat(written)).toEqual({ ok: true, alias: `${'a'.repeat(23)}\u00F1` });
  });

  it('property: an alias without dots is accepted exactly when it has 3 to 24 characters', async () => {
    await fc.assert(
      fc.property(aliasWithoutDots({ maxLength: 40 }), (written) => {
        const accepted = written.length >= 3 && written.length <= 24;

        expect(parseAliasFormat(written).ok).toBe(accepted);
      }),
    );
  });
});

describe('D-ALIASLEN: no dot at the start, none at the end and never two in a row', () => {
  it.each([
    ['a dot at the start', '.marta'],
    ['a dot at the end', 'marta.'],
    ['two dots in a row', 'mar..ta'],
    ['the «marta...» of P-39', 'marta...'],
    ['only dots', '...'],
  ])('rejects %s', (_description, written) => {
    expect(parseAliasFormat(written)).toEqual({ ok: false, violation: 'misplaced_dot' });
  });

  it.each(['mar.ta', 'm.a.r.t.a', 'marta.cocina_23'])(
    'accepts «%s», with its dots inside',
    (alias) => {
      expect(parseAliasFormat(alias)).toEqual({ ok: true, alias });
    },
  );

  it('property: an alias of a fitting length is accepted exactly when its dots are in place', async () => {
    await fc.assert(
      fc.property(writtenAlias({ minLength: 3, maxLength: 24 }), (written) => {
        const misplaced =
          written.startsWith('.') || written.endsWith('.') || written.includes('..');

        expect(parseAliasFormat(written)).toEqual(
          misplaced
            ? { ok: false, violation: 'misplaced_dot' }
            : { ok: true, alias: written.toLowerCase() },
        );
      }),
    );
  });
});

describe('ADR-0013 § 2: the first rule that fails is the one shown', () => {
  it.each([
    ['the characters before the length', `${'a'.repeat(25)} `, 'invalid_characters'],
    ['the characters before a short length', 'a ', 'invalid_characters'],
    ['the characters before the dots', '.marta cocina', 'invalid_characters'],
    ['the length before the dots, when too short', 'a.', 'too_short'],
    ['the length before the dots, when too long', `.${'a'.repeat(24)}`, 'too_long'],
  ])('reports %s', (_description, written, violation) => {
    expect(parseAliasFormat(written)).toEqual({ ok: false, violation });
  });
});

describe('PO-21.2 and ADR-0013 § 1: NFC, then only uppercase letters are converted', () => {
  it('stores «Marta_Cocina» as «marta_cocina»', () => {
    expect(parseAliasFormat('Marta_Cocina')).toEqual({ ok: true, alias: 'marta_cocina' });
  });

  it('converts «I» to «i» without any locale', () => {
    expect(parseAliasFormat('INDIA')).toEqual({ ok: true, alias: 'india' });
  });

  it('converts «Ñ» to «ñ»', () => {
    expect(parseAliasFormat('\u00D1ORA')).toEqual({ ok: true, alias: '\u00F1ora' });
  });

  it('stores an «ñ» written as «n» and a combining tilde as the one «ñ» that it looks like', () => {
    expect(parseAliasFormat('n\u0303ora')).toEqual({ ok: true, alias: '\u00F1ora' });
  });

  it('stores an «Ñ» written as «N» and a combining tilde as «ñ»', () => {
    expect(parseAliasFormat('N\u0303ORA')).toEqual({ ok: true, alias: '\u00F1ora' });
  });

  it('stores the Kelvin sign as «k», because NFC makes it the «K» that Unicode says it is', () => {
    expect(parseAliasFormat('\u212Aarta')).toEqual({ ok: true, alias: 'karta' });
  });

  it('property: normalizing is idempotent', async () => {
    await fc.assert(
      fc.property(aliasWithoutDots({ minLength: 3, maxLength: 24 }), (written) => {
        const first = parseAliasFormat(written);
        if (!first.ok) throw new Error(`«${written}» should have been accepted`);

        expect(parseAliasFormat(first.alias)).toEqual(first);
      }),
    );
  });

  it('property: upper and lower case spellings are the same alias', async () => {
    await fc.assert(
      fc.property(writtenAlias({ maxLength: 30 }), (written) => {
        expect(parseAliasFormat(written.toUpperCase())).toEqual(
          parseAliasFormat(written.toLowerCase()),
        );
      }),
    );
  });

  it('property: texts that Unicode holds equal, composed or not, give the same result', async () => {
    await fc.assert(
      fc.property(
        fc.oneof(fc.string({ unit: 'binary', maxLength: 30 }), writtenAlias({ maxLength: 30 })),
        (written) => {
          expect(parseAliasFormat(written.normalize('NFD'))).toEqual(parseAliasFormat(written));
        },
      ),
    );
  });
});

describe('PO-21.2: only a-z, ñ, 0-9, «_» and «.»', () => {
  it.each(STORED_CHARACTERS.filter((character) => character !== '.'))(
    'accepts «%s» in an alias',
    (character) => {
      const alias = `ab${character}`;

      expect(parseAliasFormat(alias)).toEqual({ ok: true, alias });
    },
  );

  it.each([
    ['a space', 'marta cocina'],
    ['a leading space, which is not trimmed', ' marta'],
    ['a trailing line feed', 'marta\n'],
    ['an accented letter', 'martá'],
    ['an accented letter written as a letter and its accent', 'marta\u0301'],
    ['a combining tilde on a letter other than «n»', 'ma\u0303rta'],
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
    ['a full-width lowercase «ｍ», which NFC leaves as it is', 'ｍarta'],
    ['a full-width uppercase «Ｍ»', 'Ｍarta'],
    ['an Angstrom sign, which NFC turns into «Å»', '\u212Barta'],
    ['a dotted capital «\u0130»', '\u0130nes'],
    ['the «@» shown in front of an alias', '@marta_cocina'],
    ['a hyphen', 'marta-cocina'],
  ])('rejects %s, as written', (_description, written) => {
    expect(parseAliasFormat(written)).toEqual({ ok: false, violation: 'invalid_characters' });
  });

  it('property: one character outside the allowed set rejects the whole alias', async () => {
    // A combining mark could join the letter before it, and a character that NFC changes could
    // become an allowed one, as the tilde and the Kelvin sign do above. Any other character stays.
    const outsider = fc
      .string({ unit: 'binary', minLength: 1, maxLength: 1 })
      .filter(
        (character) =>
          !WRITTEN_CHARACTERS.includes(character) &&
          !/\p{M}/u.test(character) &&
          character.normalize('NFC') === character,
      );

    await fc.assert(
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

  it('property: whatever is written, an accepted alias fits the check of the accounts table', async () => {
    await fc.assert(
      fc.property(
        fc.oneof(fc.string({ unit: 'binary' }), writtenAlias({ maxLength: 40 })),
        (written) => {
          const result = parseAliasFormat(written);
          if (!result.ok) return;

          expect(fitsTheTable(result.alias)).toBe(true);
        },
      ),
    );
  });
});
