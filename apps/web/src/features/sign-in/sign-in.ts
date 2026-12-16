// Signing in to an account of Cocotta (G2 § 15, c1 to c3, and «El recorrido»; ADR-0011). Identity
// Platform checks the email and the password, and the API then says whether the account exists
// here, whether its email is verified and whether the question of onboarding has its answer (`GET
// /me`, the one route that admits it unverified). The person is in only when both agree: any
// failure after the first step signs out again, so that the sign-in screen never stays with half a
// session.
import { meResponseSchema } from '@cocotta/contracts';

import { apiErrorCode } from '../../shared/api/api-error-code';
import type { ApiClient } from '../../shared/api/client';
import { CodedError } from '../../shared/errors/coded-error';
import { CODES } from '../../shared/errors/codes';
import type { MessageId } from '../../shared/i18n/message-ids';
import type { ReportHandledError } from '../../shared/observability/report-errors';
import type { SessionActions } from '../../shared/session/session';
import type { AccessibilitySync } from '../accessibility-sync/accessibility-sync';

/** What the person wrote on c1. Neither is kept, written or reported anywhere. */
export interface Credentials {
  readonly email: string;
  readonly password: string;
}

/** The errors of the form of c1 (G2 § 15, c2 and c3), above «Iniciar sesión». */
export type SignInErrorId = Extract<
  MessageId,
  'sesion.iniciar.error' | 'sesion.iniciar.bloqueo' | 'comun.sin_conexion' | 'comun.error_servidor'
>;

export type SignInOutcome =
  | {
      readonly signedIn: true;
      readonly emailVerified: boolean;
      /**
       * Whether the question of onboarding has its answer: without one, 17a asks it again on each
       * sign-in (D-ONBOARDING).
       */
      readonly onboarded: boolean;
    }
  | { readonly signedIn: false; readonly errorId: SignInErrorId };

interface SignInDependencies {
  readonly session: SessionActions;
  /** The client of the page, which signs each request with the token of the session. */
  readonly client: ApiClient;
  /** Where a bug goes, to Sentry. Absent in a build without it. */
  readonly reportError?: ReportHandledError | undefined;
  /** The choices of ACC-1 with the account, which takes those of `GET /me` (D-ACCSYNC). */
  readonly accessibility?: Pick<AccessibilitySync, 'signedIn'> | undefined;
}

const failed = (errorId: SignInErrorId): SignInOutcome => ({ signedIn: false, errorId });

/**
 * The text of a failure of Identity Platform. The credentials, whatever was wrong, and the throttle
 * are neutral (AUTH-2, D-BRUTE). The SDK that never arrived, or a request that never got an answer,
 * is the network. The SDK that refused the settings of the build was reported by the session when
 * it started; any other failure is a bug, reported with its code alone.
 */
function identityFailure(failure: unknown, reportError?: ReportHandledError): SignInErrorId {
  if (failure instanceof CodedError) {
    switch (failure.code) {
      case CODES.IDENTITY_CREDENTIALS_REJECTED:
        return 'sesion.iniciar.error';
      case CODES.IDENTITY_SIGN_IN_THROTTLED:
        return 'sesion.iniciar.bloqueo';
      case CODES.IDENTITY_NETWORK_FAILED:
      case CODES.IDENTITY_SDK_UNAVAILABLE:
        return 'comun.sin_conexion';
      case CODES.IDENTITY_SDK_START_FAILED:
        return 'comun.error_servidor';
    }
  }
  reportError?.(new CodedError(CODES.IDENTITY_SIGN_IN_FAILED));
  return 'comun.error_servidor';
}

/**
 * Signs in with what the person wrote, then asks the API for the account with the token of the new
 * session. Resolves with where the person stands, and never rejects.
 *
 * `GET /me` answers 401 `ACCOUNT_NOT_FOUND` to a user of Identity Platform without an account here,
 * such as the orphan of a sign-up that failed half-way (ADR-0011). The person then gets the same
 * error as for a wrong password, signed out, so that no answer says whether an account exists.
 * Once the person is in, the choices of ACC-1 of the account go to `accessibility` (D-ACCSYNC).
 */
export async function signInToAccount(
  { session, client, reportError, accessibility }: SignInDependencies,
  { email, password }: Credentials,
): Promise<SignInOutcome> {
  let person: { emailVerified: boolean };
  try {
    person = await session.signIn(email, password);
  } catch (failure) {
    return failed(identityFailure(failure, reportError));
  }

  /** Signs out again, and fails with `errorId`, or with the failure to sign out. */
  async function undo(errorId: SignInErrorId): Promise<SignInOutcome> {
    try {
      await session.signOut();
    } catch {
      reportError?.(new CodedError(CODES.IDENTITY_SIGN_OUT_FAILED));
      return failed('comun.error_servidor');
    }
    return failed(errorId);
  }

  // The client reads a success as JSON: a `SyntaxError` means that its body was something else, a
  // bug. Anything else is a request that never got an answer, or a token that the SDK could not
  // give, which is the network too.
  const answer = await client
    .GET('/me')
    .catch((failure: unknown): 'unreadable' | 'unanswered' =>
      failure instanceof SyntaxError ? 'unreadable' : 'unanswered',
    );
  if (answer === 'unanswered') return undo('comun.sin_conexion');
  if (answer === 'unreadable') {
    reportError?.(new CodedError(CODES.API_CONTRACT_MISMATCH));
    return undo('comun.error_servidor');
  }

  if (!answer.response.ok) {
    // Identity Platform let in a user that the API does not know: as wrong credentials (ADR-0011).
    // The other answers, a 503 of Identity Platform, a token that the API refused or a 500, have no
    // text of their own on c1, and none of them is about what the person wrote.
    return undo(
      apiErrorCode(answer.error) === 'ACCOUNT_NOT_FOUND'
        ? 'sesion.iniciar.error'
        : 'comun.error_servidor',
    );
  }

  const account = meResponseSchema.safeParse(answer.data);
  if (!account.success) {
    reportError?.(new CodedError(CODES.API_CONTRACT_MISMATCH));
    return undo('comun.error_servidor');
  }
  // D-ACCSYNCAPI: the choices of ACC-1 come in this same read, and the person is in now.
  accessibility?.signedIn(account.data.accessibility);
  // D-PASSWORD: unverified if either says so, the SDK or the token that the API read.
  return {
    signedIn: true,
    emailVerified: person.emailVerified && account.data.emailVerified,
    onboarded: account.data.onboardingAnswer !== null,
  };
}
