/**
 * The form of an invitation code (D-INVITECODE, ADR-0011).
 *
 * - **The alphabet** is the base 32 of Crockford: digits and uppercase letters without «I», «L»,
 *   «O» and «U». Nothing in it looks like anything else, and whoever types «O», «I» or «L» gets the
 *   digit they look like. 32 symbols also turn a random byte into one symbol with no bias.
 * - **24 symbols, 120 bits.** The table keeps only the SHA-256 of the code, in 32 bytes, with no
 *   salt (T3). NIST SP 800-63B lets a secret be kept with a plain approved hash only from 112 bits
 *   up; below that it asks for a salt and a password hashing scheme. With 120 bits, a copy of the
 *   database cannot be turned back into codes by trying them all.
 *
 * The API hashes the canonical form that `parseInvitationCode` returns, as UTF-8, with a port of
 * its own: the domain has no hash function (ADR-0004).
 */

/** Crockford's base 32. */
export const INVITATION_CODE_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
/** The symbols of a code. */
export const INVITATION_CODE_LENGTH = 24;
/** 5 bits a symbol. */
export const INVITATION_CODE_BITS = INVITATION_CODE_LENGTH * 5;

export type InvitationCodeResult =
  | { readonly ok: true; readonly code: string }
  | { readonly ok: false; readonly violation: 'invalid_code' };

/** Spaces and hyphens only group the symbols, and a pasted code may bring a line feed. */
const SEPARATORS = /[\s-]/gu;
const ASCII_LETTERS_AND_DIGITS = /^[0-9A-Za-z]*$/u;
const CANONICAL = new RegExp(
  `^[${INVITATION_CODE_ALPHABET}]{${String(INVITATION_CODE_LENGTH)}}$`,
  'u',
);
/** What Crockford reads as a digit. */
const READ_AS: ReadonlyMap<string, string> = new Map([
  ['I', '1'],
  ['L', '1'],
  ['O', '0'],
]);

/**
 * A code from 24 random bytes, one symbol from each (T9). The bytes come from the caller, because
 * the domain never draws chance (ADR-0004).
 */
export function invitationCodeFromRandom(random: Uint8Array): string {
  if (random.length !== INVITATION_CODE_LENGTH) {
    throw new RangeError('An invitation code needs exactly 24 random bytes.');
  }
  // 256 is 8 × 32, so each symbol comes from exactly 8 values of a byte.
  return Array.from(random, (byte) => INVITATION_CODE_ALPHABET.charAt(byte % 32)).join('');
}

/** A canonical code in six groups of four, as the script of T9 shows it. */
export function formatInvitationCode(code: string): string {
  return Array.from({ length: INVITATION_CODE_LENGTH / 4 }, (_, group) =>
    code.slice(group * 4, group * 4 + 4),
  ).join('-');
}

/**
 * The canonical form of a written code: without separators, in uppercase, with «I», «L» and «O»
 * read as digits. Only ASCII letters and digits count, so that no other character can turn into
 * one of them in uppercase, as «ß» turns into «SS».
 */
export function parseInvitationCode(written: string): InvitationCodeResult {
  const compact = written.replace(SEPARATORS, '');
  if (!ASCII_LETTERS_AND_DIGITS.test(compact)) return { ok: false, violation: 'invalid_code' };

  const symbols = Array.from(compact.toUpperCase(), (symbol) => READ_AS.get(symbol) ?? symbol);
  const code = symbols.join('');
  if (!CANONICAL.test(code)) return { ok: false, violation: 'invalid_code' };

  return { ok: true, code };
}
