// Asking for the link to reset the password (G2 § 15, c8; D-AUTHEXTRA). Identity Platform sends it,
// with its own template, to the address written, if it has an account. The screen says the same to
// any address that is well formed, with an account or without one (AUTH-2): the identity resolves
// for an address without an account too, and the throttle, which G2 gives no text on c8, says the
// same neutral confirmation.
import { parseEmail } from '@cocotta/domain';

import { CodedError } from '../../shared/errors/coded-error';
import { CODES } from '../../shared/errors/codes';
import type { MessageId } from '../../shared/i18n/message-ids';
import type { ReportHandledError } from '../../shared/observability/report-errors';
import type { SessionActions } from '../../shared/session/session';

/** The error of the field of the email (G2 § 15, c8). */
export type ResetLinkFieldErrorId = Extract<MessageId, 'cuenta.correo.error.formato'>;

/** The errors of the form of c8, above «Enviar el enlace». */
export type ResetLinkErrorId = Extract<MessageId, 'comun.sin_conexion' | 'comun.error_servidor'>;

export type ResetLinkOutcome =
  | { readonly kind: 'sent' }
  | { readonly kind: 'field-error'; readonly errorId: ResetLinkFieldErrorId }
  | { readonly kind: 'error'; readonly errorId: ResetLinkErrorId };

interface ResetLinkDependencies {
  readonly session: Pick<SessionActions, 'sendPasswordResetEmail'>;
  /** Where a bug goes, to Sentry. Absent in a build without it. */
  readonly reportError?: ReportHandledError | undefined;
}

const SENT: ResetLinkOutcome = { kind: 'sent' };
const NOT_AN_EMAIL: ResetLinkOutcome = {
  kind: 'field-error',
  errorId: 'cuenta.correo.error.formato',
};

/**
 * Asks for the link for `email`, once it has the shape of an email by the rule of the domain, the
 * one that the sign-up of the API uses too. Resolves with what the screen says, and never rejects.
 * The address goes to Identity Platform and nowhere else: no error, report or state keeps it.
 */
export async function requestResetLink(
  { session, reportError }: ResetLinkDependencies,
  email: string,
): Promise<ResetLinkOutcome> {
  if (!parseEmail(email).ok) return NOT_AN_EMAIL;
  try {
    await session.sendPasswordResetEmail(email);
  } catch (failure) {
    if (failure instanceof CodedError) {
      switch (failure.code) {
        case CODES.IDENTITY_RESET_THROTTLED:
          return SENT;
        case CODES.IDENTITY_EMAIL_REJECTED:
          return NOT_AN_EMAIL;
        case CODES.IDENTITY_NETWORK_FAILED:
        case CODES.IDENTITY_SDK_UNAVAILABLE:
          return { kind: 'error', errorId: 'comun.sin_conexion' };
        // The session reported it once, when it started.
        case CODES.IDENTITY_SDK_START_FAILED:
          return { kind: 'error', errorId: 'comun.error_servidor' };
      }
    }
    reportError?.(new CodedError(CODES.IDENTITY_RESET_EMAIL_FAILED));
    return { kind: 'error', errorId: 'comun.error_servidor' };
  }
  return SENT;
}
