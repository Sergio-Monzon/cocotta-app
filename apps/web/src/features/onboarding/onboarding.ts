// The question of onboarding (G2 § 4, 17a and 17b; D-ONBOARDING). The answer is saved with `PATCH
// /me`, on its own: the zone, which the same route changes, is never sent from here. Until it is
// saved, the account keeps `null`, and the web asks again on its next sign-in (ADR-0011).
import { meResponseSchema, type ONBOARDING_ANSWERS } from '@cocotta/contracts';

import type { ApiClient } from '../../shared/api/client';
import { CodedError } from '../../shared/errors/coded-error';
import { CODES } from '../../shared/errors/codes';
import type { MessageId } from '../../shared/i18n/message-ids';
import type { ReportHandledError } from '../../shared/observability/report-errors';
import type { OnboardingOption } from '../../shared/ui/molecules/onboarding-options/onboarding-options';

/** One of the two answers of 17a, the values of `onboarding.opcion` (G2 § 4). */
export type OnboardingAnswer = (typeof ONBOARDING_ANSWERS)[number];

/**
 * The two answers of 17a, in their fixed order and with the same weight (G2 § 4, E10). Ajustes offers
 * the same ones (D-ONBOARDINGAJUSTES), so they live here once.
 */
export const ONBOARDING_OPTIONS = [
  {
    value: 'gusto',
    labelId: 'onboarding.opcion',
    helpId: 'onboarding.opcion.ayuda',
    values: { o: 'gusto' },
  },
  {
    value: 'diario',
    labelId: 'onboarding.opcion',
    helpId: 'onboarding.opcion.ayuda',
    values: { o: 'diario' },
  },
] as const satisfies readonly (OnboardingOption & { value: OnboardingAnswer })[];

/** Why the answer was not saved: no connection, or a failure on our side. */
export type SaveFailureId = Extract<MessageId, 'comun.sin_conexion' | 'comun.error_servidor'>;

export type SaveOutcome =
  { readonly saved: true } | { readonly saved: false; readonly errorId: SaveFailureId };

interface SaveDependencies {
  /** The client of the page, which signs each request with the token of the session. */
  readonly client: ApiClient;
  /** Where a bug goes, to Sentry. Absent in a build without it. */
  readonly reportError?: ReportHandledError | undefined;
}

const failed = (errorId: SaveFailureId): SaveOutcome => ({ saved: false, errorId });

/**
 * Saves the answer of 17a. Resolves with whether it was saved, and never rejects.
 *
 * A request that never got an answer is the network. Any error answer is a failure on our side: the
 * person chose one of the two options, so nothing they did can be wrong, and a 401 also ends the
 * session, so c15 takes the place of 17a (ADR-0011). An answer outside the contract is a bug,
 * reported with its code alone.
 */
export async function saveOnboardingAnswer(
  { client, reportError }: SaveDependencies,
  answer: OnboardingAnswer,
): Promise<SaveOutcome> {
  // The client reads a success as JSON: a `SyntaxError` means that its body was something else, a
  // bug. Anything else is a request that never got an answer, or a token that the SDK could not give.
  const reply = await client
    .PATCH('/me', { body: { onboardingAnswer: answer } })
    .catch((failure: unknown): 'unreadable' | 'unanswered' =>
      failure instanceof SyntaxError ? 'unreadable' : 'unanswered',
    );
  if (reply === 'unanswered') return failed('comun.sin_conexion');
  if (
    reply === 'unreadable' ||
    (reply.response.ok && !meResponseSchema.safeParse(reply.data).success)
  ) {
    reportError?.(new CodedError(CODES.API_CONTRACT_MISMATCH));
    return failed('comun.error_servidor');
  }
  if (!reply.response.ok) return failed('comun.error_servidor');
  return { saved: true };
}
