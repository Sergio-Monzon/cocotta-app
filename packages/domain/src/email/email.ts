/**
 * The shape of an email at sign-up (ADR-0011): the domain checks it before anything is created, so
 * that Identity Platform never refuses an address that the API let through. Its refusal would end in
 * a 500 with no trace of why, as the review of T5 found.
 *
 * - **Exactly one «@».** Before it, atoms of letters, digits and the symbols that RFC 5322 allows
 *   unquoted, joined by single dots. After it, two labels or more of letters, digits and hyphens,
 *   with no hyphen at either end: a domain name, not `localhost` or an address in brackets.
 * - **Only ASCII,** as the `type="email"` field of a browser accepts it. No quotes, no spaces.
 * - **The limits of RFC 5321 § 4.5.3.1:** 64 characters before the «@», 63 in a label and 254 in
 *   all.
 * - **Never changed:** the address is returned as it was written. Identity Platform decides how it
 *   compares two of them.
 * - **Never in the answer.** A refusal is one fixed value, so nothing can log the address.
 *
 * | Violation       | Error of G2 § 15             |
 * | --------------- | ---------------------------- |
 * | `invalid_email` | the error of the email field |
 */

/** RFC 5321 § 4.5.3.1.3: the longest path is 256 characters, of which 2 are the angle brackets. */
export const EMAIL_MAX_LENGTH = 254;
/** RFC 5321 § 4.5.3.1.1. */
export const EMAIL_LOCAL_PART_MAX_LENGTH = 64;

export type EmailViolation = 'invalid_email';

export type EmailResult =
  | { readonly ok: true; readonly email: string }
  | { readonly ok: false; readonly violation: EmailViolation };

/** The characters of an atom of RFC 5322 § 3.2.3, which need no quotes. */
const ATOM = "[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+";
/** A label of a domain name: up to 63 letters, digits and hyphens, with no hyphen at either end. */
const LABEL = '[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?';

const SHAPE = new RegExp(`^(${ATOM}(?:\\.${ATOM})*)@${LABEL}(?:\\.${LABEL})+$`, 'u');

export function parseEmail(written: string): EmailResult {
  // First, so that a long text is never tried against the pattern.
  if (written.length > EMAIL_MAX_LENGTH) return { ok: false, violation: 'invalid_email' };

  const local = SHAPE.exec(written)?.[1];
  if (local === undefined || local.length > EMAIL_LOCAL_PART_MAX_LENGTH) {
    return { ok: false, violation: 'invalid_email' };
  }
  return { ok: true, email: written };
}
