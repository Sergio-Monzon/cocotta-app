import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import {
  formatInvitationCode,
  INVITATION_CODE_ALPHABET,
  INVITATION_CODE_BITS,
  INVITATION_CODE_LENGTH,
  invitationCodeFromRandom,
  parseInvitationCode,
} from '../../src/invitation/invitation-code.js';

// Sources: D-INVITECODE (the PO creates codes with a script, T9), ADR-0011 (the form of the code is
// checked in the domain first; the table keeps only its SHA-256, so the code has to be impossible to
// guess from that hash) and the migration of the invitations (a `bytea` of 32 bytes).

const randomBytes = fc.uint8Array({
  minLength: INVITATION_CODE_LENGTH,
  maxLength: INVITATION_CODE_LENGTH,
});
const code = randomBytes.map((bytes) => invitationCodeFromRandom(bytes));

describe('The alphabet: easy to read aloud and to type', () => {
  it('is the 32 symbols of Crockford, without «I», «L», «O» or «U»', () => {
    expect(INVITATION_CODE_ALPHABET).toBe('0123456789ABCDEFGHJKMNPQRSTVWXYZ');
    expect(new Set(INVITATION_CODE_ALPHABET).size).toBe(32);
  });

  it('gives 24 symbols, 120 bits: above the 112 that NIST asks of a secret kept as a plain hash', () => {
    // SP 800-63B, look-up secrets: one of fewer than 112 bits has to be salted and stretched, and the
    // table of T3 keeps a plain SHA-256. 32 symbols are 5 bits each.
    expect(INVITATION_CODE_LENGTH).toBe(24);
    expect(INVITATION_CODE_BITS).toBe(INVITATION_CODE_LENGTH * Math.log2(32));
    expect(INVITATION_CODE_BITS).toBeGreaterThanOrEqual(112);
  });
});

describe('A code from random bytes, for the script of T9', () => {
  it('turns each byte into the symbol of its value modulo 32', () => {
    const low = Uint8Array.from({ length: 24 }, (_, index) => index);
    const high = Uint8Array.from({ length: 24 }, (_, index) => index + 7 * 32);

    expect(invitationCodeFromRandom(low)).toBe('0123456789ABCDEFGHJKMNPQ');
    expect(invitationCodeFromRandom(high)).toBe('0123456789ABCDEFGHJKMNPQ');
  });

  it.each([23, 25, 0])('refuses %i bytes', (length) => {
    expect(() => invitationCodeFromRandom(new Uint8Array(length))).toThrow(RangeError);
  });

  it('has no bias: each symbol comes from exactly 8 of the 256 values of a byte', () => {
    const counts = new Map<string, number>();
    for (let value = 0; value < 256; value += 1) {
      const symbol = invitationCodeFromRandom(new Uint8Array(24).fill(value)).charAt(0);
      counts.set(symbol, (counts.get(symbol) ?? 0) + 1);
    }

    expect([...counts.keys()].sort().join('')).toBe(
      Array.from(INVITATION_CODE_ALPHABET).sort().join(''),
    );
    expect(new Set(counts.values())).toEqual(new Set([8]));
  });

  it('property: every code it makes is a valid code, also once shown in groups', async () => {
    await fc.assert(
      fc.property(code, (made) => {
        expect(parseInvitationCode(made)).toEqual({ ok: true, code: made });
        expect(parseInvitationCode(formatInvitationCode(made))).toEqual({ ok: true, code: made });
      }),
    );
  });
});

describe('Showing a code', () => {
  it('shows it in six groups of four', () => {
    expect(formatInvitationCode('0123456789ABCDEFGHJKMNPQ')).toBe('0123-4567-89AB-CDEF-GHJK-MNPQ');
  });
});

describe('ADR-0011: the form of the code the person writes', () => {
  const CODE = '0123456789ABCDEFGHJKMNPQ';

  it.each([
    ['as shown', '0123-4567-89AB-CDEF-GHJK-MNPQ'],
    ['without the hyphens', CODE],
    ['in lowercase', '0123-4567-89ab-cdef-ghjk-mnpq'],
    ['with spaces', '0123 4567 89AB CDEF GHJK MNPQ'],
    ['pasted with a line feed', `${CODE}\n`],
    ['with «O» for zero and «l» for one', 'Ol23-4567-89AB-CDEF-GHJK-MNPQ'],
  ])('accepts it %s', (_description, written) => {
    expect(parseInvitationCode(written)).toEqual({ ok: true, code: CODE });
  });

  it('reads «I», «i», «L», «l», «O» and «o» as the digit they look like', () => {
    expect(parseInvitationCode('IiLlOo456789ABCDEFGHJKMN')).toEqual({
      ok: true,
      code: '111100456789ABCDEFGHJKMN',
    });
  });

  it.each([
    ['nothing', ''],
    ['one symbol short', CODE.slice(1)],
    ['one symbol too many', `${CODE}0`],
    ['a «U», which the alphabet leaves out', `U${CODE.slice(1)}`],
    ['another sign', `*${CODE.slice(1)}`],
    ['a full-width letter', `Ａ${CODE.slice(1)}`],
    ['an «ß», whose uppercase is «SS»', `ß${CODE.slice(2)}`],
  ])('rejects %s', (_description, written) => {
    expect(parseInvitationCode(written)).toEqual({ ok: false, violation: 'invalid_code' });
  });

  it('property: reading a code twice gives the same code', async () => {
    await fc.assert(
      fc.property(fc.string({ unit: 'binary', maxLength: 40 }), (written) => {
        const once = parseInvitationCode(written);
        if (!once.ok) return;

        expect(parseInvitationCode(once.code)).toEqual(once);
      }),
    );
  });

  it('property: an accepted code holds only the 24 symbols of the alphabet', async () => {
    await fc.assert(
      fc.property(
        fc.oneof(
          fc.string({ unit: 'binary', maxLength: 40 }),
          fc.string({
            unit: fc.constantFrom(...Array.from('0123456789abcdefghijklmnopqrstuvwxyz- ')),
            maxLength: 40,
          }),
        ),
        (written) => {
          const result = parseInvitationCode(written);
          if (!result.ok) return;

          expect(result.code).toMatch(/^[0-9A-HJKMNP-TV-Z]{24}$/u);
        },
      ),
    );
  });
});
