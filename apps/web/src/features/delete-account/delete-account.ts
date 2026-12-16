// Deleting the account (G2 § 15, c14; ADR-0011, «Borrar la cuenta»; D-DELETE). The SDK checks the
// password again, which gives the person a new ID token whose sign-in is recent (D-DELETERECENT);
// then `DELETE /me` goes with that token, and once the API has deleted the account the page signs
// out on this device. Every refusal is read from its `code`, never from its body (D-ERRORBODY). The
// function resolves and never rejects: the screen says what failed with the texts of the catalog,
// and only a bug goes to Sentry, with its code alone. The password goes straight to the SDK: it is
// never kept, returned, written or reported.
import { apiErrorCode } from '../../shared/api/api-error-code';
import type { ApiClient } from '../../shared/api/client';
import { CodedError } from '../../shared/errors/coded-error';
import { CODES } from '../../shared/errors/codes';
import type { MessageId } from '../../shared/i18n/message-ids';
import type { ReportHandledError } from '../../shared/observability/report-errors';
import type { SessionActions } from '../../shared/session/session';

/** The errors of c14 above «Borrar la cuenta», which are not about what the field holds. */
export type DeleteAccountErrorId = Extract<
  MessageId,
  | 'cuenta.borrar.error.demo'
  | 'sesion.iniciar.bloqueo'
  | 'comun.sin_conexion'
  | 'comun.error_servidor'
>;

/** The error of c14 under the field of the password. */
export type DeleteAccountFieldErrorId = Extract<MessageId, 'cuenta.borrar.error.contrasena'>;

export type DeleteAccountOutcome =
  /** The account is deleted, and the page signed out: the screen takes the person to c1. */
  | { readonly kind: 'deleted' }
  | { readonly kind: 'field-error'; readonly errorId: DeleteAccountFieldErrorId }
  | { readonly kind: 'error'; readonly errorId: DeleteAccountErrorId };

/** The outcomes of a deletion that did not happen: the person stays on c14 and may try again. */
export type DeleteAccountFailure = Exclude<DeleteAccountOutcome, { kind: 'deleted' }>;

interface Dependencies {
  readonly session: Pick<SessionActions, 'reauthenticate' | 'signOut'>;
  /** The client of the page, which signs each request with the token of the session. */
  readonly client: ApiClient;
  /** Where a bug goes, to Sentry. Absent in a build without it. */
  readonly reportError?: ReportHandledError | undefined;
}

const DELETED: DeleteAccountOutcome = Object.freeze({ kind: 'deleted' });
const failed = (errorId: DeleteAccountErrorId): DeleteAccountFailure => ({
  kind: 'error',
  errorId,
});

/**
 * The outcome of a failure to check the password again. The wrong password goes under its field:
 * the person is signed in, so it reveals no account. The throttle has the text of c1 (D-BRUTE). The
 * SDK that never arrived, or a request that never got an answer, is the network. A session that
 * ended elsewhere, or the SDK that refused the settings of the build, which the session reported
 * when it started, are no bug here; any other failure is one, reported with its code alone.
 */
function reauthenticationOutcome(
  failure: unknown,
  reportError?: ReportHandledError,
): DeleteAccountFailure {
  if (failure instanceof CodedError) {
    switch (failure.code) {
      case CODES.IDENTITY_CREDENTIALS_REJECTED:
        return { kind: 'field-error', errorId: 'cuenta.borrar.error.contrasena' };
      case CODES.IDENTITY_SIGN_IN_THROTTLED:
        return failed('sesion.iniciar.bloqueo');
      case CODES.IDENTITY_NETWORK_FAILED:
      case CODES.IDENTITY_SDK_UNAVAILABLE:
        return failed('comun.sin_conexion');
      case CODES.IDENTITY_SESSION_ENDED:
      case CODES.IDENTITY_SDK_START_FAILED:
        return failed('comun.error_servidor');
    }
  }
  reportError?.(new CodedError(CODES.IDENTITY_REAUTHENTICATION_FAILED));
  return failed('comun.error_servidor');
}

/**
 * Deletes the account of whoever is signed in, after checking `password` again. Nothing is sent if
 * the check fails. `DELETE /me` carries the new ID token of the check: the SDK keeps it on the same
 * `User`, and the API client asks that `User` for the token of each request (ADR-0011).
 *
 * A 403 `ACCOUNT_PROTECTED` is the account of the README (D-DELETE). A 403 `SIGN_IN_NOT_RECENT`
 * right after the check means that the clocks disagree by more than 5 minutes, or a bug, so it is
 * reported. A 401 also ends the session, so c15 takes the place of the screen. The other refusals,
 * as a 503 of Identity Platform or of a busy instance, or a 500 that the API reported itself, are the
 * state of the API, not a bug of the web.
 *
 * Once the API has deleted the account, the page signs out. The SDK only clears this device then, so
 * the user that no longer exists does not matter to it; if even that fails, which is a bug, it is
 * reported, and the account is still deleted.
 */
export async function deleteAccount(
  { session, client, reportError }: Dependencies,
  password: string,
): Promise<DeleteAccountOutcome> {
  try {
    await session.reauthenticate(password);
  } catch (failure) {
    return reauthenticationOutcome(failure, reportError);
  }

  // A request that never got an answer, or a token that the SDK could not give, is the network. A
  // 204 has no body, so the client reads none.
  const reply = await client.DELETE('/me').catch(() => 'unanswered' as const);
  if (reply === 'unanswered') return failed('comun.sin_conexion');

  if (!reply.response.ok) {
    const code = apiErrorCode(reply.error);
    if (code === 'ACCOUNT_PROTECTED') return failed('cuenta.borrar.error.demo');
    if (code === 'SIGN_IN_NOT_RECENT') {
      reportError?.(new CodedError(CODES.ACCOUNT_DELETION_SIGN_IN_NOT_RECENT));
    }
    return failed('comun.error_servidor');
  }

  try {
    await session.signOut();
  } catch {
    reportError?.(new CodedError(CODES.IDENTITY_SIGN_OUT_FAILED));
  }
  return DELETED;
}
