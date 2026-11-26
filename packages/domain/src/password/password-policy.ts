/**
 * The password policy (D-PASSWORD, D-PASSWORD15 and ADR-0011): from 15 to 4096 characters, with no
 * composition rules. NIST SP 800-63B-4 (§ 3.1.1.2) asks for 15 when the password is the only
 * factor, as it is here. The domain checks it because `createUser` of Identity Platform only asks
 * for 6 characters.
 *
 * - **Counted in Unicode code points,** as NIST asks (§ 3.1.1.2): an emoji is one character.
 * - **Without normalizing.** NIST suggests NFC before hashing, and the hash is not ours: Identity
 *   Platform keeps the password exactly as the API passes it, and the web signs in with exactly
 *   what the person types. Normalizing only to count would measure another text.
 * - **Never in the answer.** The result is one of three fixed values, so nothing can log it.
 *
 * | Violation   | Error of G2 § 15                 |
 * | ----------- | -------------------------------- |
 * | `too_short` | `cuenta.contrasena.error.corta`  |
 * | `too_long`  | none yet: the web stops it first |
 */

/** D-PASSWORD15, which raises the 12 of D-PASSWORD. */
export const PASSWORD_MIN_LENGTH = 15;
/** The maximum of the password policy of Identity Platform (ADR-0011). */
export const PASSWORD_MAX_LENGTH = 4096;

export type PasswordViolation = 'too_short' | 'too_long';

export type PasswordCheck =
  { readonly ok: true } | { readonly ok: false; readonly violation: PasswordViolation };

export function checkPassword(password: string): PasswordCheck {
  // A code point takes one or two UTF-16 units, so a longer text cannot fit, and it is not split.
  if (password.length > 2 * PASSWORD_MAX_LENGTH) return { ok: false, violation: 'too_long' };

  const codePoints = Array.from(password).length;
  if (codePoints < PASSWORD_MIN_LENGTH) return { ok: false, violation: 'too_short' };
  if (codePoints > PASSWORD_MAX_LENGTH) return { ok: false, violation: 'too_long' };
  return { ok: true };
}
