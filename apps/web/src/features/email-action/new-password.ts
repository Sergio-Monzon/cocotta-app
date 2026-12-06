// The new password from the link of an email (G2 § 15, c9; ADR-0011). The page checks the code of
// the link with Identity Platform, which gives the email of its account without using the code;
// then it checks the new password with the rule of the domain, and sets it with the code, which it
// uses up. The password goes from the form to Identity Platform, never through the API, so the rule
// is only the web's: it gives each error in its field, and it is no barrier (ADR-0011).
import { checkPassword, type PasswordViolation } from '@cocotta/domain';

import { CodedError } from '../../shared/errors/coded-error';
import { CODES } from '../../shared/errors/codes';
import type { MessageId } from '../../shared/i18n/message-ids';
import type { ReportHandledError } from '../../shared/observability/report-errors';
import type { SessionActions } from '../../shared/session/session';
import type { LinkFailureId } from './link-state-view';

/** The errors of the field of the new password (G2 § 15, c9). */
export type NewPasswordFieldErrorId = Extract<
  MessageId,
  'cuenta.contrasena.error.corta' | 'cuenta.contrasena.error.contexto'
>;

export type LinkCheck =
  | { readonly kind: 'valid'; readonly email: string }
  | { readonly kind: 'unusable' }
  | { readonly kind: 'error'; readonly errorId: LinkFailureId };

export type NewPasswordOutcome =
  | { readonly kind: 'saved' }
  | { readonly kind: 'unusable' }
  | { readonly kind: 'field-error'; readonly errorId: NewPasswordFieldErrorId }
  | { readonly kind: 'error'; readonly errorId: LinkFailureId };

interface NewPasswordDependencies {
  readonly session: Pick<SessionActions, 'checkPasswordResetCode' | 'confirmPasswordReset'>;
  /** Where a bug goes, to Sentry. Absent in a build without it. */
  readonly reportError?: ReportHandledError | undefined;
}

export interface NewPasswordRequest {
  /** The one-time code of the link, which only lives in the memory of the page. */
  readonly code: string;
  /** The email of the account of the link, as `checkResetLink` gave it. */
  readonly email: string;
  /** What the person wrote, straight from the form. Never kept, written or reported. */
  readonly password: string;
}

/**
 * What a failure of Identity Platform means for c9. A link that no longer serves is the error state,
 * whatever the reason (AUTH-2). No connection, or an SDK that never arrived, is the network, as on
 * c1. The SDK that refused to start was reported by the session, and the throttle is no bug. Any
 * other failure is reported with its code alone, never with the code of the link or the password.
 */
function failureOf(
  failure: unknown,
  reportError: ReportHandledError | undefined,
): { readonly kind: 'unusable' } | { readonly kind: 'error'; readonly errorId: LinkFailureId } {
  if (failure instanceof CodedError) {
    switch (failure.code) {
      case CODES.IDENTITY_ACTION_CODE_REJECTED:
        return { kind: 'unusable' };
      case CODES.IDENTITY_NETWORK_FAILED:
      case CODES.IDENTITY_SDK_UNAVAILABLE:
        return { kind: 'error', errorId: 'comun.sin_conexion' };
      case CODES.IDENTITY_SDK_START_FAILED:
      case CODES.IDENTITY_RESET_THROTTLED:
        return { kind: 'error', errorId: 'comun.error_servidor' };
    }
  }
  reportError?.(new CodedError(CODES.IDENTITY_PASSWORD_RESET_FAILED));
  return { kind: 'error', errorId: 'comun.error_servidor' };
}

/** Checks the code of the link, without using it. Resolves with what c9 shows, and never rejects. */
export async function checkResetLink(
  { session, reportError }: NewPasswordDependencies,
  code: string,
): Promise<LinkCheck> {
  try {
    return { kind: 'valid', email: await session.checkPasswordResetCode(code) };
  } catch (failure) {
    return failureOf(failure, reportError);
  }
}

/** The error of the field for each way in which the rule refuses a password. */
const FIELD_ERRORS: Readonly<Record<PasswordViolation, NewPasswordFieldErrorId | undefined>> = {
  too_short: 'cuenta.contrasena.error.corta',
  contains_context: 'cuenta.contrasena.error.contexto',
  // The field stops at the maximum (D-FIELDLIMIT), so the person never gets here, and G2 has no
  // text for it. A password that does is not sent.
  too_long: undefined,
};

/**
 * Checks the new password with the rule of the domain (D-PASSWORD15 and D-PASSWORDWORDS), and sets
 * it with the code of the link. The alias of the account is unknown here, so the rule gets the email
 * of the link alone: «cocotta» and the part of the email before its «@». Resolves with what c9
 * shows, and never rejects.
 */
export async function saveNewPassword(
  { session, reportError }: NewPasswordDependencies,
  { code, email, password }: NewPasswordRequest,
): Promise<NewPasswordOutcome> {
  const rule = checkPassword(password, { email });
  if (!rule.ok) {
    const errorId = FIELD_ERRORS[rule.violation];
    return errorId === undefined
      ? { kind: 'error', errorId: 'comun.error_servidor' }
      : { kind: 'field-error', errorId };
  }
  try {
    await session.confirmPasswordReset(code, password);
  } catch (failure) {
    // The policy of Identity Platform is the length alone (D-PASSWORD15).
    if (failure instanceof CodedError && failure.code === CODES.IDENTITY_PASSWORD_REJECTED) {
      return { kind: 'field-error', errorId: 'cuenta.contrasena.error.corta' };
    }
    return failureOf(failure, reportError);
  }
  return { kind: 'saved' };
}
