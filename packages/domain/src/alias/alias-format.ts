/**
 * The format part of the alias rule (PO-15, PO-21.2 and COM-1). It needs nothing but the text.
 *
 * Not here, because each one needs more than the format: uniqueness, the Unicode skeleton used
 * as its key («rn» against «m»), reserved aliases, which compare with that same key, and never
 * releasing the alias of a deleted account.
 */

/** PO-15: the «@» shown in front of an alias is not part of it, so it does not count. */
export const ALIAS_MAX_LENGTH = 24;

export type AliasFormatViolation = 'empty' | 'invalid_characters' | 'too_long';

export type AliasFormatResult =
  | { readonly ok: true; readonly alias: string }
  | { readonly ok: false; readonly violation: AliasFormatViolation };

/**
 * What a person may write: the allowed characters and their uppercase forms. It is spelled out,
 * with no `i` flag, because `/k/iu` also matches the Kelvin sign (U+212A), and PO-21.2 rejects
 * any character outside the set exactly as written.
 */
const WRITABLE_ALIAS = /^[a-zA-ZñÑ0-9_.]+$/;

/** Returns the alias to store, or the rule it breaks. Only uppercase letters are converted. */
export function parseAliasFormat(written: string): AliasFormatResult {
  if (written === '') {
    return { ok: false, violation: 'empty' };
  }
  if (!WRITABLE_ALIAS.test(written)) {
    return { ok: false, violation: 'invalid_characters' };
  }
  if (written.length > ALIAS_MAX_LENGTH) {
    return { ok: false, violation: 'too_long' };
  }
  // `toLowerCase` ignores the locale, so «I» gives «i» on a Turkish system too.
  return { ok: true, alias: written.toLowerCase() };
}
