import fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import {
  checkPassword,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
} from '../../src/password/password-policy.js';

// Sources: D-PASSWORD (no composition rules, NIST 800-63B), D-PASSWORD15 (at least 15 characters,
// as NIST SP 800-63B-4 § 3.1.1.2 asks of a password that is the only factor), ADR-0011
// (at most 4096, the maximum of the policy of Identity Platform; checked in the domain because
// `createUser` only asks for 6) and NIST SP 800-63B § 3.1.1.2 (each Unicode code point counts as
// one character).

const EMOJI = '🍲'; // One code point, two UTF-16 units.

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

describe('NIST SP 800-63B: each code point is one character', () => {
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

  it('property: a password is accepted exactly when it has 15 to 4096 code points', () => {
    fc.assert(
      fc.property(fc.string({ unit: 'binary', maxLength: 40 }), (password) => {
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

  it('property: the answer is one of three fixed values, so it never carries the password', () => {
    const ANSWERS = [
      { ok: true },
      { ok: false, violation: 'too_short' },
      { ok: false, violation: 'too_long' },
    ];
    const password = fc.oneof(
      fc.string({ unit: 'binary', maxLength: 40 }),
      fc.string({ unit: 'binary', minLength: 4090, maxLength: 4100 }),
    );

    fc.assert(
      fc.property(password, (written) => {
        expect(ANSWERS).toContainEqual(checkPassword(written));
      }),
      { numRuns: 50 },
    );
  });
});
