// The link of the verification email (G2 § 15, c9; ADR-0011, «Cómo verifica el correo la web»). The
// page applies the code of the link with Identity Platform, which uses it up and marks the email of
// its account verified. The ID token of a person signed in here still says that it is not, and the
// API reads `email_verified` from that token, so the session then asks for a new one.
import { meResponseSchema } from '@cocotta/contracts';

import type { ApiClient } from '../../shared/api/client';
import { CodedError } from '../../shared/errors/coded-error';
import { CODES } from '../../shared/errors/codes';
import type { ReportHandledError } from '../../shared/observability/report-errors';
import type { SessionActions } from '../../shared/session/session';
import { ONBOARDING_PATH } from '../sign-in/return-path';
import type { LinkFailureId } from './link-state-view';

export type VerifyLinkOutcome =
  | { readonly kind: 'verified' }
  | { readonly kind: 'unusable' }
  | { readonly kind: 'error'; readonly errorId: LinkFailureId };

interface VerifyLinkDependencies {
  readonly session: Pick<SessionActions, 'applyVerificationCode' | 'refreshEmailVerification'>;
  /** Where a bug goes, to Sentry. Absent in a build without it. */
  readonly reportError?: ReportHandledError | undefined;
}

/**
 * Applies the code of the link, which uses it up. Resolves with what c9 shows, and never rejects. A
 * link that no longer serves is the error state, whatever the reason (AUTH-2). No connection, or an
 * SDK that never arrived, is the network, as on c1. The SDK that refused to start was reported by the
 * session. Any other failure is reported with its code alone, never with the code of the link.
 */
export async function applyVerifyLink(
  { session, reportError }: VerifyLinkDependencies,
  code: string,
): Promise<VerifyLinkOutcome> {
  try {
    await session.applyVerificationCode(code);
  } catch (failure) {
    if (failure instanceof CodedError) {
      switch (failure.code) {
        case CODES.IDENTITY_ACTION_CODE_REJECTED:
          return { kind: 'unusable' };
        case CODES.IDENTITY_NETWORK_FAILED:
        case CODES.IDENTITY_SDK_UNAVAILABLE:
          return { kind: 'error', errorId: 'comun.sin_conexion' };
        case CODES.IDENTITY_SDK_START_FAILED:
          return { kind: 'error', errorId: 'comun.error_servidor' };
      }
    }
    reportError?.(new CodedError(CODES.IDENTITY_VERIFICATION_CODE_FAILED));
    return { kind: 'error', errorId: 'comun.error_servidor' };
  }
  return { kind: 'verified' };
}

/**
 * Gives the person signed in here a new ID token, which says that the email is verified, so that the
 * API reads it (`refreshEmailVerification`). Resolves once it has tried, and never rejects: the code
 * is used, so the email is verified whatever happens here. As on c7, a session that ended meanwhile,
 * no connection and the throttle are no bugs; a person still signed in keeps the old token, and c7
 * asks again with «Ya lo verifiqué». Any other failure is reported with its code alone.
 */
export async function refreshVerifiedSession({
  session,
  reportError,
}: VerifyLinkDependencies): Promise<void> {
  try {
    await session.refreshEmailVerification();
  } catch (failure) {
    if (failure instanceof CodedError) {
      switch (failure.code) {
        case CODES.IDENTITY_SESSION_ENDED:
        case CODES.IDENTITY_NETWORK_FAILED:
        case CODES.IDENTITY_SDK_UNAVAILABLE:
        case CODES.IDENTITY_VERIFICATION_THROTTLED:
          return;
      }
    }
    reportError?.(new CodedError(CODES.IDENTITY_VERIFICATION_FAILED));
  }
}

interface ContinueDependencies {
  /** The client of the page, which signs each request with the token of the session. */
  readonly client: ApiClient;
  /** Where a bug goes, to Sentry. Absent in a build without it. */
  readonly reportError?: ReportHandledError | undefined;
}

/**
 * Where «Continuar» leads the person signed in here (G2 § 15, «El recorrido»): to 17a while the
 * question of onboarding has no answer (D-ONBOARDING), as `GET /me` says, and home otherwise.
 * Resolves with the path, and never rejects.
 *
 * When the API cannot say, the person goes home, as before T11.4: the email is verified whatever
 * happens here, and an account without an answer is asked again on its next sign-in. A request that
 * never got an answer, or an error answer, is the state of the API; a 401 also ends the session, and
 * c15 takes the place of the home page (ADR-0011). An answer outside the contract is a bug, reported
 * with its code alone.
 */
export async function continuePath({ client, reportError }: ContinueDependencies): Promise<string> {
  // The client reads a success as JSON: a `SyntaxError` means that its body was something else.
  const answer = await client
    .GET('/me')
    .catch((failure: unknown): 'unreadable' | 'unanswered' =>
      failure instanceof SyntaxError ? 'unreadable' : 'unanswered',
    );
  if (answer === 'unanswered') return '/';
  if (answer !== 'unreadable' && !answer.response.ok) return '/';
  const account = answer === 'unreadable' ? undefined : meResponseSchema.safeParse(answer.data);
  if (account?.success !== true) {
    reportError?.(new CodedError(CODES.API_CONTRACT_MISMATCH));
    return '/';
  }
  return account.data.onboardingAnswer === null ? ONBOARDING_PATH : '/';
}
