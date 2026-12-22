import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { ALIAS_CHARACTERS } from '../../src/alias/alias-lists.js';
import {
  checkPassword,
  PASSWORD_CONTEXT_MIN_LENGTH,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
} from '../../src/password/password-policy.js';
import type { PasswordCheck, PasswordContext } from '../../src/password/password-policy.js';

// Sources: D-PASSWORD (no composition rules), D-PASSWORD15 (at least 15 characters, the good
// practice of NIST SP 800-63B-4 § 3.1.1.2 for a password that is the only factor), D-PASSWORDWORDS
// (no «cocotta», alias or local part of the email inside the password, and no list of common
// passwords), ADR-0011 (at most 4096, the maximum of the policy of Identity Platform; checked in
// the domain because `createUser` only asks for 6) and NIST SP 800-63B-4 § 3.1.1.2, cited as good
// practice (each Unicode code point counts as one character).

const EMOJI = '🍲'; // One code point, two UTF-16 units.
const CONTAINS_CONTEXT: PasswordCheck = { ok: false, violation: 'contains_context' };

describe('D-PASSWORD15: from 15 to 4096 characters', () => {
  it('publishes the minimum and the maximum', () => {
    expect(PASSWORD_MIN_LENGTH).toBe(15);
    expect(PASSWORD_MAX_LENGTH).toBe(4096);
  });

  it.each([
    ['nothing', '', 'too_short'],
    ['12 characters, the minimum before D-PASSWORD15', 'a'.repeat(12), 'too_short'],
    ['13 characters', 'a'.repeat(13), 'too_short'],
    ['14 characters', 'a'.repeat(14), 'too_short'],
    ['4097 characters', 'a'.repeat(4097), 'too_long'],
    ['8193 UTF-16 units', 'a'.repeat(8193), 'too_long'],
  ])('rejects %s', (_description, password, violation) => {
    expect(checkPassword(password)).toEqual({ ok: false, violation });
  });

  it.each([
    ['15 characters', 'a'.repeat(15)],
    ['4096 characters', 'a'.repeat(4096)],
  ])('accepts %s', (_description, password) => {
    expect(checkPassword(password)).toEqual({ ok: true });
  });
});

describe('D-PASSWORD15: each code point is one character, as NIST SP 800-63B-4 recommends', () => {
  it('accepts 15 emoji, which are 30 UTF-16 units', () => {
    expect(checkPassword(EMOJI.repeat(15))).toEqual({ ok: true });
  });

  it('rejects 8 emoji, although they are 16 UTF-16 units', () => {
    expect(checkPassword(EMOJI.repeat(8))).toEqual({ ok: false, violation: 'too_short' });
  });

  it('accepts 4096 emoji, which are 8192 UTF-16 units', () => {
    expect(checkPassword(EMOJI.repeat(4096))).toEqual({ ok: true });
  });

  it('rejects 4097 emoji', () => {
    expect(checkPassword(EMOJI.repeat(4097))).toEqual({ ok: false, violation: 'too_long' });
  });

  it('counts the password as it comes, without normalizing it: Identity Platform keeps it so', () => {
    // «é» as «e» and a combining accent is two code points; in NFC it would be one.
    expect(checkPassword('e\u0301'.repeat(8))).toEqual({ ok: true });
  });

  it('property: without «cocotta», a password is accepted exactly when it has 15 to 4096 code points', async () => {
    await fc.assert(
      fc.property(fc.string({ unit: 'binary', maxLength: 40 }), (password) => {
        fc.pre(!password.toLowerCase().normalize('NFC').includes('cocotta'));
        const codePoints = Array.from(password).length;

        expect(checkPassword(password).ok).toBe(codePoints >= 15 && codePoints <= 4096);
      }),
    );
  });
});

describe('D-PASSWORD: no composition rules', () => {
  it.each([
    ['a phrase with spaces', 'una frase que recuerdo'],
    ['the same character fifteen times', 'a'.repeat(15)],
    ['only digits', '123456789012345'],
    ['only lowercase letters', 'abcdefghijklmno'],
  ])('accepts %s', (_description, password) => {
    expect(checkPassword(password)).toEqual({ ok: true });
  });

  it('property: the answer is one of four fixed values, so it never carries the password', async () => {
    const ANSWERS = [
      { ok: true },
      { ok: false, violation: 'too_short' },
      { ok: false, violation: 'too_long' },
      { ok: false, violation: 'contains_context' },
    ];
    const password = fc.oneof(
      fc.string({ unit: 'binary', maxLength: 40 }),
      fc.string({ unit: 'binary', minLength: 4090, maxLength: 4100 }),
      fc.string({ maxLength: 20 }).map((text) => `${text}Cocotta${text}xxxxxxxxxx`),
    );
    const context = fc.record(
      { alias: fc.string({ maxLength: 24 }), email: fc.string({ maxLength: 40 }) },
      { requiredKeys: [] },
    );

    await fc.assert(
      fc.property(password, context, (written, known) => {
        expect(ANSWERS).toContainEqual(checkPassword(written, known));
      }),
      { numRuns: 50 },
    );
  });
});

describe('D-PASSWORDWORDS: no «cocotta», alias or email inside the password', () => {
  const MARTA: PasswordContext = { alias: 'marta_cocina', email: 'marta.garcia@example.com' };

  it('publishes the minimum length of a context word', () => {
    expect(PASSWORD_CONTEXT_MIN_LENGTH).toBe(4);
  });

  it.each([
    ['«cocotta» at the start', 'cocotta es lo mejor'],
    ['«cocotta» in the middle', 'mi receta de cocotta favorita'],
    ['«cocotta» at the end, in capitals', 'me encanta COCOTTA'],
    ['«cocotta» with a capital, glued to digits', 'Cocotta2026Cocotta'],
  ])('rejects %s, even when the caller knows nothing else', (_description, password) => {
    expect(checkPassword(password)).toEqual(CONTAINS_CONTEXT);
  });

  it.each([
    ['the alias', 'marta_cocina_2026', { alias: 'marta_cocina' }],
    ['the alias, in capitals', 'soy MARTA_COCINA otra vez', { alias: 'marta_cocina' }],
    [
      'the local part of the email',
      'marta.garcia y su perro',
      { email: 'marta.garcia@example.com' },
    ],
    ['the local part, in capitals', 'MARTA.GARCIA1985!!', { email: 'marta.garcia@example.com' }],
    ['the alias of 4 characters, the minimum', 'lunares en el cielo', { alias: 'luna' }],
  ])('rejects a password that holds %s', (_description, password, context) => {
    expect(checkPassword(password, context)).toEqual(CONTAINS_CONTEXT);
  });

  it('only counts the email up to its last «@»: the domain is not a context word', () => {
    expect(checkPassword('example.com es mi casa', MARTA)).toEqual({ ok: true });
    // Only a quoted local part can hold an «@», and a domain never does.
    const QUOTED = { email: 'luna@sol@example.com' };

    expect(checkPassword('mi luna@sol favorito', QUOTED)).toEqual(CONTAINS_CONTEXT);
    expect(checkPassword('lunas y soles de verano', QUOTED)).toEqual({ ok: true });
  });

  it('checks an email without «@» whole, so the order of the field checks does not matter', () => {
    expect(checkPassword('martagarcia1985xyz', { email: 'martagarcia' })).toEqual(CONTAINS_CONTEXT);
    expect(checkPassword('martagarci y su perro', { email: 'martagarcia' })).toEqual({ ok: true });
  });

  it('accepts a password that holds none of them', () => {
    expect(checkPassword('una frase que recuerdo', MARTA)).toEqual({ ok: true });
    expect(checkPassword('marta y su cocina de 2026', MARTA)).toEqual({ ok: true });
  });

  it('compares in NFC, so «ñ» matches whether it is one character or «n» and a tilde', () => {
    const NFD_ALIAS = 'pen\u0303a_cocina';

    expect(checkPassword('la peña_cocina de 2026', { alias: NFD_ALIAS })).toEqual(CONTAINS_CONTEXT);
    expect(checkPassword(`la ${NFD_ALIAS} de 2026`, { alias: 'peña_cocina' })).toEqual(
      CONTAINS_CONTEXT,
    );
  });

  it.each([
    ['an empty alias', 'una frase que recuerdo', { alias: '' }],
    ['an empty email', 'una frase que recuerdo', { email: '' }],
    ['an email with nothing before «@»', 'una frase que recuerdo', { email: '@example.com' }],
    ['an alias of 3 characters', 'una banana muy grande', { alias: 'ana' }],
    ['a local part of 2 characters', 'jo jo jo y otro jo', { email: 'jo@example.com' }],
    ['a word of 4 code points that NFC makes 3', 'las peñas del río', { alias: 'pen\u0303' }],
  ])('ignores %s, so a short word never rejects everything', (_description, password, context) => {
    expect(checkPassword(password, context)).toEqual({ ok: true });
  });

  it('checks the length first: a short password with «cocotta» is too short', () => {
    expect(checkPassword('cocotta')).toEqual({ ok: false, violation: 'too_short' });
    expect(checkPassword(`cocotta${'a'.repeat(4090)}`)).toEqual({
      ok: false,
      violation: 'too_long',
    });
  });

  // The characters of a stored alias (ADR-0013), so that a word is one the person could have.
  const word = (minLength: number, maxLength: number) =>
    fc.string({
      unit: fc.constantFrom(...Array.from(ALIAS_CHARACTERS)),
      minLength,
      maxLength,
    });
  // Printable ASCII around the word: a combining mark right after it would change it in NFC.
  const around = fc.string({ unit: 'grapheme-ascii', maxLength: 20 });

  it('property: a password that holds a context word of 4 or more, in any case, is rejected', async () => {
    const casing = fc.constantFrom(
      (text: string) => text,
      (text: string) => text.toUpperCase(),
      (text: string) => text.charAt(0).toUpperCase() + text.slice(1),
    );
    const known = fc.constantFrom(
      (text: string): PasswordContext => ({ alias: text }),
      (text: string): PasswordContext => ({ email: `${text}@example.com` }),
    );

    await fc.assert(
      fc.property(word(4, 24), around, around, casing, known, (held, before, after, cased, as) => {
        const password = `${before}${cased(held)}${after}${'x'.repeat(15)}`;

        expect(checkPassword(password, as(held))).toEqual(CONTAINS_CONTEXT);
      }),
    );
  });

  it('property: a context word shorter than 4 never changes the answer', async () => {
    const password = fc.oneof(
      fc.string({ unit: 'binary', maxLength: 40 }),
      fc.tuple(word(0, 3), around).map(([held, text]) => `${text}${held}${text}xxxxxxxxxxxxxxx`),
    );

    await fc.assert(
      fc.property(password, word(0, 3), (written, short) => {
        expect(checkPassword(written, { alias: short, email: `${short}@example.com` })).toEqual(
          checkPassword(written),
        );
      }),
    );
  });

  it('property: a context only ever adds the rejection `contains_context`', async () => {
    const password = fc.oneof(
      fc.string({ unit: 'binary', maxLength: 40 }),
      fc.tuple(word(0, 24), around).map(([held, text]) => `${text}${held}${text}`),
    );
    const context = fc.record(
      { alias: word(0, 24), email: fc.tuple(word(0, 24), around).map(([a, b]) => `${a}@${b}`) },
      { requiredKeys: [] },
    );

    await fc.assert(
      fc.property(password, context, (written, known) => {
        const plain = checkPassword(written);
        const withContext = checkPassword(written, known);

        expect(withContext).toEqual(plain.ok && !withContext.ok ? CONTAINS_CONTEXT : plain);
      }),
    );
  });
});
