/**
 * Whether an invitation still signs someone up (D-INVITECODE, D-CODEATTEMPTS and ADR-0011).
 *
 * The use case finds the invitation by the hash of its code, inside the transaction of the sign-up,
 * and asks here what to answer. Each refusal maps to one error of G2 § 15:
 *
 * | Refusal     | Error                        |
 * | ----------- | ---------------------------- |
 * | `used`      | `alta.codigo.error.usado`    |
 * | `spent`     | `alta.codigo.error.agotado`  |
 * | `expired`   | `alta.codigo.error.caducado` |
 * | `not_found` | `alta.codigo.error.no_valido` |
 *
 * A code that does not even have the form (`parseInvitationCode`) gets `alta.codigo.error.no_valido`
 * too, before anything is looked up.
 */

/** D-INVITECODE: 14 days of 24 hours, as the check `invitations_expiry` counts them. */
export const INVITATION_VALIDITY_HOURS = 336;

/** D-CODEATTEMPTS: the sign-ups with an email that already has an account that spend a code. */
export const MAX_TAKEN_EMAIL_ATTEMPTS = 3;

/** The columns of `invitations` that the rule reads. */
export interface InvitationState {
  /** The first instant at which the code no longer works. */
  readonly expiresAt: Date;
  readonly usedAt: Date | null;
  readonly takenEmailAttempts: number;
}

export type InvitationRefusal = 'used' | 'spent' | 'expired' | 'not_found';

export type InvitationCheck =
  { readonly ok: true } | { readonly ok: false; readonly refusal: InvitationRefusal };

const HOUR_IN_MS = 60 * 60 * 1000;

/**
 * The expiry of a code created at `createdAt`. Hours, not days: adding days to an instant depends
 * on the time zone around a change of the clocks, and adding hours does not.
 */
export function invitationExpiresAt(createdAt: Date): Date {
  return new Date(createdAt.getTime() + INVITATION_VALIDITY_HOURS * HOUR_IN_MS);
}

/**
 * D-CODEATTEMPTS: the count that the API adds outside the transaction it rolls back. When it
 * reaches 3, the answer carries the error of the email and that of the spent code at once.
 */
export function isInvitationSpent(takenEmailAttempts: number): boolean {
  return takenEmailAttempts >= MAX_TAKEN_EMAIL_ATTEMPTS;
}

/**
 * ADR-0011's order: used, spent, expired, and not found when there is no invitation with that
 * hash. The errors say no more than that (D-INVITECODE).
 */
export function checkInvitation(
  invitation: InvitationState | undefined,
  now: Date,
): InvitationCheck {
  if (invitation === undefined) return { ok: false, refusal: 'not_found' };
  if (invitation.usedAt !== null) return { ok: false, refusal: 'used' };
  if (isInvitationSpent(invitation.takenEmailAttempts)) return { ok: false, refusal: 'spent' };
  if (now.getTime() >= invitation.expiresAt.getTime()) return { ok: false, refusal: 'expired' };
  return { ok: true };
}
