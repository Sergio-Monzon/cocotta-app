import { BRAND_ALIAS } from '../alias/alias-lists.js';
import { normalizeText } from '../text/normalize.js';

/**
 * The password policy (D-PASSWORD, D-PASSWORD15, D-PASSWORDWORDS and ADR-0011): from 15 to 4096
 * characters, with no composition rules, and without the words that anyone who knows the person
 * would try first. The domain checks it because `createUser` of Identity Platform only asks for 6
 * characters and checks no words.
 *
 * - **15 characters,** the good practice of NIST SP 800-63B-4 (§ 3.1.1.2) when the password is the
 *   only factor, as it is here. NIST is a reference, not a rule that binds Cocotta (ADR-0011).
 * - **Counted in Unicode code points,** as that same guide recommends: an emoji is one character.
 * - **Without normalizing the password.** The hash is not ours: Identity Platform keeps the
 *   password exactly as the API passes it, and the web signs in with exactly what the person
 *   types. Normalizing only to count would measure another text.
 * - **No context words** (D-PASSWORDWORDS): «cocotta», the alias and the part of the email before
 *   its last «@». The comparison ignores case and compares in NFC, and only there: nothing that is
 *   counted, kept or sent changes.
 * - **No list of common passwords** (D-PASSWORDWORDS): the PO decided not to adopt one (ADR-0011).
 * - **Never in the answer.** The result is one of four fixed values, so nothing can log it.
 *
 * | Violation          | Error of G2 § 15                   |
 * | ------------------ | ---------------------------------- |
 * | `too_short`        | `cuenta.contrasena.error.corta`    |
 * | `too_long`         | none yet: the web stops it first   |
 * | `contains_context` | `cuenta.contrasena.error.contexto` |
 */

/** D-PASSWORD15, which raises the 12 of D-PASSWORD. */
export const PASSWORD_MIN_LENGTH = 15;
/** The maximum of the password policy of Identity Platform (ADR-0011). */
export const PASSWORD_MAX_LENGTH = 4096;
/**
 * D-PASSWORDWORDS: a context word counts from 4 code points, in the form it is compared in. An
 * empty word is inside every password, and one of 3 or fewer is inside many ordinary words, as
 * «ana» is in «banana»: the rule would then refuse phrases for a reason the person cannot see.
 */
export const PASSWORD_CONTEXT_MIN_LENGTH = 4;

export type PasswordViolation = 'too_short' | 'too_long' | 'contains_context';

export type PasswordCheck =
  { readonly ok: true } | { readonly ok: false; readonly violation: PasswordViolation };

/** D-PASSWORDWORDS: what the caller knows about the person, when it knows it. */
export interface PasswordContext {
  /** The alias, as it is stored (ADR-0013), without its «@». */
  readonly alias?: string;
  /** The email. Only the part before its last «@» counts, or all of it if it has none. */
  readonly email?: string;
}

export function checkPassword(password: string, context: PasswordContext = {}): PasswordCheck {
  // A code point takes one or two UTF-16 units, so a longer text cannot fit, and it is not split.
  if (password.length > 2 * PASSWORD_MAX_LENGTH) return { ok: false, violation: 'too_long' };

  const codePoints = Array.from(password).length;
  if (codePoints < PASSWORD_MIN_LENGTH) return { ok: false, violation: 'too_short' };
  if (codePoints > PASSWORD_MAX_LENGTH) return { ok: false, violation: 'too_long' };
  if (holdsContextWord(password, context)) return { ok: false, violation: 'contains_context' };
  return { ok: true };
}

/**
 * The form in which two texts are compared: without case, because «Cocotta2026» guesses the same
 * as «cocotta2026», and in NFC, because «ñ» can come as one character or as «n» and a tilde.
 * `toLowerCase` follows Unicode, with no locale.
 */
function comparable(text: string): string {
  return normalizeText(text.toLowerCase(), 'NFC');
}

function localPart(email: string): string {
  const at = email.lastIndexOf('@');
  return at === -1 ? email : email.slice(0, at);
}

function holdsContextWord(password: string, { alias, email }: PasswordContext): boolean {
  const written = comparable(password);
  const words = [BRAND_ALIAS, alias, email === undefined ? undefined : localPart(email)];
  return words.some((word) => {
    if (word === undefined) return false;
    const compared = comparable(word);
    return Array.from(compared).length >= PASSWORD_CONTEXT_MIN_LENGTH && written.includes(compared);
  });
}
