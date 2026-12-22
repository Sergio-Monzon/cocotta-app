import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { parseAliasFormat } from '../../src/alias/alias-format.js';
import { checkPassword } from '../../src/password/password-policy.js';
import { normalizeText } from '../../src/text/normalize.js';

/** Marks of two classes in the wrong order, which `normalize` sorts one step at a time. */
const marks = (count: number) => '\u0315'.repeat(count) + '\u0300'.repeat(count);

describe('normalizeText', () => {
  it('normalizes as the text itself would, with up to 30 marks on one letter', () => {
    const text = `n\u0303andú ﬁ a${marks(15)}b`;

    for (const form of ['NFC', 'NFD', 'NFKD'] as const) {
      expect(normalizeText(text, form)).toBe(text.normalize(form));
    }
  });

  it('keeps 30 marks of a longer run, and what comes after it', () => {
    expect(normalizeText(`a${'\u0315'.repeat(31)}b`, 'NFD')).toBe(`a${'\u0315'.repeat(30)}b`);
    expect(normalizeText(`a${'\u0315'.repeat(95)}b`, 'NFD')).toBe(`a${'\u0315'.repeat(30)}b`);
  });

  it('property: any text without long runs stays the same text', async () => {
    await fc.assert(
      fc.property(fc.string({ unit: 'grapheme' }), (text) => {
        expect(normalizeText(text, 'NFC')).toBe(text.normalize('NFC'));
      }),
    );
  });
});

// The body of a request can hold 1 MiB, and anyone can send one to `POST /accounts`. Without the
// limit, that takes minutes, and the instance answers nobody meanwhile. These take some 5 s each.
describe('a text full of marks', () => {
  const hostile = `a${marks(40_000)}`;

  it('is refused at once as an alias', { timeout: 2_000 }, () => {
    expect(parseAliasFormat(hostile)).toEqual({ ok: false, violation: 'invalid_characters' });
  });

  it('is compared at once with a password', { timeout: 2_000 }, () => {
    expect(checkPassword('una frase bien larga', { alias: hostile }).ok).toBe(true);
  });
});
