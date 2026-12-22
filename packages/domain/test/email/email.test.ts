import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import {
  EMAIL_LOCAL_PART_MAX_LENGTH,
  EMAIL_MAX_LENGTH,
  parseEmail,
} from '../../src/email/email.js';

// Sources: ADR-0011 (the sign-up checks the shape of the email in the domain, before anything is
// created, and answers 400 with the code of that rule), and the review of T5 (an email that Identity
// Platform refuses would end in a 500, so the domain has to refuse it first). The limits are those
// of RFC 5321 § 4.5.3.1: 64 for the part before the «@» and 254 for the whole address.

const INVALID = { ok: false, violation: 'invalid_email' };

/** Letters and digits, as a label of a domain name has them at either end. ASCII only. */
const LABEL_ENDS = Array.from('abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789');

const label = fc
  .tuple(
    fc.constantFrom(...LABEL_ENDS),
    fc.string({ unit: fc.constantFrom(...LABEL_ENDS, '-'), maxLength: 10 }),
    fc.constantFrom(...LABEL_ENDS),
  )
  .map(([first, middle, last]) => `${first}${middle}${last}`);

const atom = fc.string({
  unit: fc.constantFrom(...LABEL_ENDS, ...Array.from("!#$%&'*+/=?^_`{|}~-")),
  minLength: 1,
  maxLength: 8,
});

const email = fc
  .tuple(
    fc.array(atom, { minLength: 1, maxLength: 3 }),
    fc.array(label, { minLength: 2, maxLength: 4 }),
  )
  .map(([atoms, labels]) => `${atoms.join('.')}@${labels.join('.')}`);

describe('An email with the shape of an address', () => {
  it.each([
    'persona@example.com',
    'Persona.Nombre@Example.COM',
    'first.last+recetas@mail.example.org',
    "o'brien@example.com",
    'a@b.co',
    '1234@123.example',
    'x-y@sub-domain.example.com',
  ])('accepts %s, as it was written', (written) => {
    expect(parseEmail(written)).toEqual({ ok: true, email: written });
  });

  it('accepts any address made of dot-separated atoms, an «@» and two labels or more', async () => {
    await fc.assert(
      fc.property(email, (written) => {
        expect(parseEmail(written)).toEqual({ ok: true, email: written });
      }),
    );
  });
});

describe('An email that Identity Platform could refuse, refused first', () => {
  it.each([
    ['nothing', ''],
    ['no «@»', 'persona.example.com'],
    ['two «@»', 'persona@otra@example.com'],
    ['nothing before the «@»', '@example.com'],
    ['nothing after the «@»', 'persona@'],
    ['a domain without a dot', 'persona@localhost'],
    ['a space inside', 'per sona@example.com'],
    ['a space around it', ' persona@example.com'],
    ['a line feed at the end', 'persona@example.com\n'],
    ['a dot at the start', '.persona@example.com'],
    ['a dot at the end of the local part', 'persona.@example.com'],
    ['two dots in a row', 'per..sona@example.com'],
    ['a label that starts with a hyphen', 'persona@-example.com'],
    ['a label that ends with a hyphen', 'persona@example-.com'],
    ['an empty label', 'persona@example..com'],
    ['a dot at the end of the domain', 'persona@example.com.'],
    ['a letter outside ASCII', 'peña@example.com'],
    ['a domain outside ASCII', 'persona@exämple.com'],
    ['a quoted local part', '"per sona"@example.com'],
    ['an address literal', 'persona@[192.0.2.1]'],
    ['an underscore in the domain', 'persona@my_example.com'],
  ])('refuses %s', (_name, written) => {
    expect(parseEmail(written)).toEqual(INVALID);
  });

  it('accepts 64 characters before the «@» and refuses 65 (RFC 5321)', () => {
    expect(EMAIL_LOCAL_PART_MAX_LENGTH).toBe(64);
    const local = 'a'.repeat(EMAIL_LOCAL_PART_MAX_LENGTH);

    expect(parseEmail(`${local}@example.com`).ok).toBe(true);
    expect(parseEmail(`${local}a@example.com`)).toEqual(INVALID);
  });

  it('accepts 63 characters in a label and refuses 64', () => {
    expect(parseEmail(`persona@${'b'.repeat(63)}.com`).ok).toBe(true);
    expect(parseEmail(`persona@${'b'.repeat(64)}.com`)).toEqual(INVALID);
  });

  it('accepts 254 characters in all and refuses 255 (RFC 5321)', () => {
    expect(EMAIL_MAX_LENGTH).toBe(254);
    const domainOf = (length: number) => {
      const labels = Array.from({ length: Math.floor(length / 50) }, () => 'c'.repeat(49));
      const rest = length - labels.length * 50;
      return [...labels, 'd'.repeat(rest)].join('.');
    };
    const longest = `persona@${domainOf(EMAIL_MAX_LENGTH - 'persona@'.length)}`;

    expect(longest).toHaveLength(254);
    expect(parseEmail(longest).ok).toBe(true);
    expect(parseEmail(`a${longest}`)).toEqual(INVALID);
  });

  it('refuses a long text without trying it, as a cheap first step', () => {
    expect(parseEmail(`${'a'.repeat(100_000)}@example.com`)).toEqual(INVALID);
  });

  it('never accepts a text with whitespace or without exactly one «@»', async () => {
    await fc.assert(
      fc.property(fc.string({ maxLength: 40 }), (written) => {
        const atSigns = written.split('@').length - 1;
        fc.pre(atSigns !== 1 || /\s/u.test(written));
        expect(parseEmail(written)).toEqual(INVALID);
      }),
    );
  });

  it('only answers with one of two fixed shapes, so the email never travels in a refusal', async () => {
    await fc.assert(
      fc.property(fc.string(), (written) => {
        const result = parseEmail(written);
        expect(result.ok ? result.email : result).toEqual(result.ok ? written : INVALID);
      }),
    );
  });
});
