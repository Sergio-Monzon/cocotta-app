// Verifying the email (G2 § 15, c7; ADR-0011, «La verificación del correo»). An account whose email
// is not verified only sees c7 (D-PASSWORD), which can send the verification email again, and check
// whether the person already opened its link. Both go through the session, never the SDK: the new
// ID token, which the API reads `email_verified` from, can only be taken there.
import { meResponseSchema } from '@cocotta/contracts';

import type { ApiClient } from '../../shared/api/client';
import { CodedError } from '../../shared/errors/coded-error';
import { CODES } from '../../shared/errors/codes';
import type { MessageId } from '../../shared/i18n/message-ids';
import type { ReportHandledError } from '../../shared/observability/report-errors';
import type { SessionActions } from '../../shared/session/session';

/**
 * The messages of c7, above «Ya lo verifiqué» (G2 § 15): what it is doing while a button runs, and
 * how it ended.
 */
export type VerifyEmailMessageId = Extract<
  MessageId,
  | 'verificar.comprobando'
  | 'verificar.enviando'
  | 'verificar.reenviado'
  | 'verificar.pendiente'
  | 'verificar.demasiados'
  | 'comun.sin_conexion'
  | 'comun.error_servidor'
>;

export type CheckOutcome =
  | {
      readonly verified: true;
      /**
       * Whether the question of onboarding has its answer: without one, c7 sends the person to 17a
       * (D-ONBOARDING).
       */
      readonly onboarded: boolean;
    }
  | {
      readonly verified: false;
      readonly messageId: VerifyEmailMessageId;
      /**
       * Whether the SDK read the email as verified, when it answered; absent when it did not. The
       * API did not confirm it, so c7 keeps holding its route while this is true (D-PASSWORD).
       */
      readonly sessionVerified?: boolean;
    };

interface ResendDependencies {
  readonly session: SessionActions;
  /** Where a bug goes, to Sentry. Absent in a build without it. */
  readonly reportError?: ReportHandledError | undefined;
}

interface CheckDependencies extends ResendDependencies {
  /** The client of the page, which signs each request with the token of the session. */
  readonly client: ApiClient;
}

/**
 * The text of a failure of the identity on c7. No network, or no SDK, is the network. A session that
 * ended elsewhere signs out on its own, and the guard takes the person to c1, so its text never
 * stays. `throttled` is the text of Identity Platform's throttle, which only means something for the
 * emails. Any other failure is a bug, reported with its code alone: the person's email stays here.
 */
function identityFailure(
  failure: unknown,
  throttled: VerifyEmailMessageId,
  reportError?: ReportHandledError,
): VerifyEmailMessageId {
  if (failure instanceof CodedError) {
    switch (failure.code) {
      case CODES.IDENTITY_VERIFICATION_THROTTLED:
        return throttled;
      case CODES.IDENTITY_NETWORK_FAILED:
      case CODES.IDENTITY_SDK_UNAVAILABLE:
        return 'comun.sin_conexion';
      case CODES.IDENTITY_SESSION_ENDED:
        return 'comun.error_servidor';
    }
  }
  reportError?.(new CodedError(CODES.IDENTITY_VERIFICATION_FAILED));
  return 'comun.error_servidor';
}

/**
 * «Reenviar el correo»: Identity Platform sends another verification email, and c7 says so; or says
 * that it sent several already, when it stops them for a while. Resolves with the message of c7, and
 * never rejects. Only this button sends an email: c7 sends none when it opens.
 */
export async function resendVerification({
  session,
  reportError,
}: ResendDependencies): Promise<VerifyEmailMessageId> {
  try {
    await session.sendEmailVerification();
  } catch (failure) {
    return identityFailure(failure, 'verificar.demasiados', reportError);
  }
  return 'verificar.reenviado';
}

/**
 * «Ya lo verifiqué»: reads the person again with a new ID token, and then asks the API for the
 * account with that token. The email is verified only if both say so (D-PASSWORD), and otherwise
 * c7 says that it is not yet. The same account says whether the question of onboarding has its
 * answer. Resolves with where the person stands, and never rejects.
 *
 * A 401 means that the API no longer accepts the session, as for an account deleted here: the API
 * client marks it expired, and c15 takes the place of c7.
 */
export async function checkVerification({
  session,
  client,
  reportError,
}: CheckDependencies): Promise<CheckOutcome> {
  let sessionVerified: boolean;
  try {
    sessionVerified = (await session.refreshEmailVerification()).emailVerified;
  } catch (failure) {
    return {
      verified: false,
      messageId: identityFailure(failure, 'comun.error_servidor', reportError),
    };
  }
  /** Not verified yet, with what the SDK read, so that c7 knows whether to keep holding its route. */
  const failed = (messageId: VerifyEmailMessageId): CheckOutcome => ({
    verified: false,
    messageId,
    sessionVerified,
  });

  // The client reads a success as JSON: a `SyntaxError` means that its body was something else, a
  // bug. Anything else is a request that never got an answer, or a token that the SDK could not give.
  const answer = await client
    .GET('/me')
    .catch((failure: unknown): 'unreadable' | 'unanswered' =>
      failure instanceof SyntaxError ? 'unreadable' : 'unanswered',
    );
  if (answer === 'unanswered') return failed('comun.sin_conexion');
  if (answer === 'unreadable') {
    reportError?.(new CodedError(CODES.API_CONTRACT_MISMATCH));
    return failed('comun.error_servidor');
  }
  if (!answer.response.ok) return failed('comun.error_servidor');

  const account = meResponseSchema.safeParse(answer.data);
  if (!account.success) {
    reportError?.(new CodedError(CODES.API_CONTRACT_MISMATCH));
    return failed('comun.error_servidor');
  }
  return sessionVerified && account.data.emailVerified
    ? { verified: true, onboarded: account.data.onboardingAnswer !== null }
    : failed('verificar.pendiente');
}
