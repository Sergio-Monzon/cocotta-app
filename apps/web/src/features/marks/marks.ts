// What the page of a recipe asks of the API about its marks (ADR-0021). As in `collections.ts`, every
// function resolves and never rejects: the screen says what failed with the texts of the catalog, and
// only an answer outside the contract goes to Sentry, with its code alone.
import {
  markResponseSchema,
  todaysMarkResponseSchema,
  type MarkResponse,
  type TodaysMarkResponse,
} from '@cocotta/contracts';

import { apiErrorCode } from '../../shared/api/api-error-code';
import type { ApiClient } from '../../shared/api/client';
import { replyOf } from '../../shared/api/reply';
import { CodedError } from '../../shared/errors/coded-error';
import { CODES } from '../../shared/errors/codes';
import type { MessageId } from '../../shared/i18n/message-ids';
import type { ReportHandledError } from '../../shared/observability/report-errors';

interface Dependencies {
  /** The client of the page, which signs each request with the token of the session. */
  readonly client: ApiClient;
  /** Where a bug goes, to Sentry. Absent in a build without it. */
  readonly reportError?: ReportHandledError | undefined;
}

/** Why a recipe was not marked, or its mark not withdrawn. */
export type MarkErrorId = Extract<
  MessageId,
  | 'comun.demasiado_rapido'
  | 'comun.error_servidor'
  | 'receta.marca.limite'
  | 'receta.marca.no_disponible'
  | 'receta.marca.otro_dia'
  | 'receta.marca.sin_conexion'
>;

const REFUSALS: Partial<Record<string, MarkErrorId>> = {
  MARK_DAY_OVER: 'receta.marca.otro_dia',
  MARKS_DAILY_FULL: 'receta.marca.limite',
  RECIPE_NOT_FOUND: 'receta.marca.no_disponible',
  REQUESTS_TOO_FAST: 'comun.demasiado_rapido',
};

/** Whether the recipe is marked today, or nothing if it could not know. */
export async function loadTodaysMark(
  { client, reportError }: Dependencies,
  recipeId: string,
): Promise<TodaysMarkResponse | undefined> {
  const reply = await replyOf(
    client.GET('/recipes/{id}/marks', { params: { path: { id: recipeId } } }),
  );
  if (reply === 'unanswered' || (reply !== 'unreadable' && !reply.response.ok)) return undefined;
  const body = todaysMarkResponseSchema.safeParse(reply === 'unreadable' ? undefined : reply.data);
  if (body.success) return body.data;
  reportError?.(new CodedError(CODES.API_CONTRACT_MISMATCH));
  return undefined;
}

interface Failed {
  readonly kind: 'failed';
  readonly errorId: MarkErrorId;
}

export type MarkOutcome =
  | ({ readonly kind: 'marked' } & MarkResponse)
  /** It was already marked today, as in another tab. Without a day if it could not know it. */
  | { readonly kind: 'already'; readonly day: string | undefined }
  | Failed;

/** Marks a recipe as cooked today, in the time zone of the account (COM-3). */
export async function markRecipe(
  { client, reportError }: Dependencies,
  recipeId: string,
): Promise<MarkOutcome> {
  const reply = await replyOf(
    client.POST('/recipes/{id}/marks', { params: { path: { id: recipeId } } }),
  );
  if (reply === 'unanswered') return { kind: 'failed', errorId: 'receta.marca.sin_conexion' };
  if (reply !== 'unreadable' && !reply.response.ok) {
    const code = apiErrorCode(reply.error);
    if (code === 'RECIPE_ALREADY_MARKED') {
      // The refusal does not say the day, which withdrawing it needs.
      const today = await loadTodaysMark({ client, reportError }, recipeId);
      return { kind: 'already', day: today?.day ?? undefined };
    }
    return { kind: 'failed', errorId: REFUSALS[code] ?? 'comun.error_servidor' };
  }
  const body = markResponseSchema.safeParse(reply === 'unreadable' ? undefined : reply.data);
  if (body.success) return { kind: 'marked', ...body.data };
  reportError?.(new CodedError(CODES.API_CONTRACT_MISMATCH));
  return { kind: 'failed', errorId: 'comun.error_servidor' };
}

export type WithdrawOutcome = { readonly kind: 'withdrawn' } | Failed;

/** Withdraws the mark of a day. It is no error that it was already withdrawn: the API answers the same. */
export async function withdrawMark(
  client: ApiClient,
  recipeId: string,
  day: string,
): Promise<WithdrawOutcome> {
  const reply = await replyOf(
    client.DELETE('/recipes/{id}/marks/{day}', { params: { path: { id: recipeId, day } } }),
  );
  if (reply === 'unanswered') return { kind: 'failed', errorId: 'receta.marca.sin_conexion' };
  // It has no body, so there is none to check.
  if (reply === 'unreadable' || reply.response.ok) return { kind: 'withdrawn' };
  return {
    kind: 'failed',
    errorId: REFUSALS[apiErrorCode(reply.error)] ?? 'comun.error_servidor',
  };
}
