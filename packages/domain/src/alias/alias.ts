/**
 * The whole rule of the alias in the domain: the format, then the reserved aliases, and the key
 * that the caller stores (ADR-0013 § 2). The fifth rule, «not available», is the caller's: the key
 * is taken when `alias_keys` already has it, whether active, retired or confusable with either.
 *
 * | Violation, or what the caller finds | Error of G2 § 15           |
 * | ----------------------------------- | -------------------------- |
 * | `reserved`                          | `alias.error.reservado`    |
 * | the key is already in `alias_keys`  | `alias.error.no_disponible` |
 *
 * The other violations are those of `parseAliasFormat`.
 */
import { parseAliasFormat, type AliasFormatViolation } from './alias-format.js';
import { aliasKey } from './alias-key.js';
import { BRAND_ALIAS, RESERVED_ALIASES } from './alias-lists.js';

export type AliasViolation = AliasFormatViolation | 'reserved';

export type AliasResult =
  | { readonly ok: true; readonly alias: string; readonly key: string }
  | { readonly ok: false; readonly violation: AliasViolation };

/** PO-21.2: the reserved aliases compare by their key, so their variants are reserved too. */
const RESERVED_KEYS: ReadonlySet<string> = new Set(
  RESERVED_ALIASES.map((alias) => aliasKey(alias)),
);

/**
 * D-ALIASBRAND: a key that holds this one anywhere is reserved, with the same violation and text.
 * The other reserved aliases only match a whole key.
 */
const BRAND_KEY = aliasKey(BRAND_ALIAS);

/** Returns the stored form and its key, or the first rule that the written alias breaks. */
export function parseAlias(written: string): AliasResult {
  const format = parseAliasFormat(written);
  if (!format.ok) return format;

  const key = aliasKey(format.alias);
  if (RESERVED_KEYS.has(key) || key.includes(BRAND_KEY)) {
    return { ok: false, violation: 'reserved' };
  }

  return { ok: true, alias: format.alias, key };
}
