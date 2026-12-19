/**
 * The format of an alias: the first three rules of ADR-0013 § 2, which need nothing but the text.
 * The reserved aliases and the key are in `alias.ts`, and «not available» is the caller's, because
 * only the table of keys knows it.
 *
 * Each violation maps to one error of G2 § 15:
 *
 * | Violation            | Error                    |
 * | -------------------- | ------------------------ |
 * | `invalid_characters` | `alias.error.caracteres` |
 * | `too_short`          | `alias.error.corto`      |
 * | `too_long`           | `alias.error.largo`      |
 * | `misplaced_dot`      | `alias.error.puntos`     |
 */

import { normalizeText } from '../text/normalize.js';

/** D-ALIASLEN. */
export const ALIAS_MIN_LENGTH = 3;
/** PO-15: the «@» shown in front of an alias is not part of it, so it does not count. */
export const ALIAS_MAX_LENGTH = 24;

export type AliasFormatViolation =
  'invalid_characters' | 'too_short' | 'too_long' | 'misplaced_dot';

export type AliasFormatResult =
  | { readonly ok: true; readonly alias: string }
  | { readonly ok: false; readonly violation: AliasFormatViolation };

/**
 * What a person may write, after NFC: the characters of `ALIAS_CHARACTERS` and their uppercase
 * forms. It is spelled out, with no `i` flag, because `/k/iu` also matches the Kelvin sign
 * (U+212A), and PO-21.2 rejects any character outside the set.
 */
const WRITABLE_ALIAS = /^[a-zA-ZñÑ0-9_.]*$/u;

/** D-ALIASLEN: a dot at the start, at the end, or two in a row. */
const MISPLACED_DOT = /^\.|\.\.|\.$/u;

/**
 * Returns the stored form of an alias, or the first rule it breaks (ADR-0013 § 1 and § 2).
 *
 * NFC first, so that an «ñ» written as «n» and a combining tilde is the «ñ» it looks like. NFC
 * leaves a full-width «ｍ» as it is, so it is rejected. It does turn the Kelvin sign into «K»,
 * because Unicode holds them to be the same character.
 */
export function parseAliasFormat(written: string): AliasFormatResult {
  const composed = normalizeText(written, 'NFC');
  if (!WRITABLE_ALIAS.test(composed)) {
    return { ok: false, violation: 'invalid_characters' };
  }
  // Every allowed character is a single UTF-16 unit, so `length` counts characters here.
  if (composed.length < ALIAS_MIN_LENGTH) {
    return { ok: false, violation: 'too_short' };
  }
  if (composed.length > ALIAS_MAX_LENGTH) {
    return { ok: false, violation: 'too_long' };
  }
  if (MISPLACED_DOT.test(composed)) {
    return { ok: false, violation: 'misplaced_dot' };
  }
  // `toLowerCase` ignores the locale, so «I» gives «i» on a Turkish system too. Only «A» to «Z»
  // and «Ñ» are left to convert.
  return { ok: true, alias: composed.toLowerCase() };
}
