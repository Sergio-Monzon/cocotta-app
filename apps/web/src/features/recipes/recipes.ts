// What the screens of the recipes ask of the API (G2 § 16, ADR-0015). Every function resolves and
// never rejects: the screen says what failed with the texts of the catalog, and only a bug, an answer
// outside the contract, goes to Sentry, with its code alone. A 401 also ends the session, so c15
// takes the place of the screen (ADR-0011).
import {
  recipeListResponseSchema,
  recipeResponseSchema,
  type RecipeListResponse,
  type RecipeResponse,
} from '@cocotta/contracts';

import { apiErrorCode } from '../../shared/api/api-error-code';
import type { ApiClient } from '../../shared/api/client';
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

/** A recipe of the list. */
export type RecipeSummary = RecipeListResponse['recipes'][number];

/** What a request of the client gives, whether it succeeded or not. */
interface Reply {
  readonly response: Response;
  readonly data?: unknown;
  readonly error?: unknown;
}

/**
 * The reply of a request; `unanswered` if it never got one, the network; or `unreadable` if it was a
 * success whose body is no JSON, which is a bug.
 */
async function replyOf(call: Promise<Reply>): Promise<Reply | 'unanswered' | 'unreadable'> {
  return call.catch((failure: unknown) =>
    failure instanceof SyntaxError ? 'unreadable' : 'unanswered',
  );
}

/** The recipes of whoever is signed in, the last one saved first, or nothing if it failed. */
export async function loadRecipes({
  client,
  reportError,
}: Dependencies): Promise<readonly RecipeSummary[] | undefined> {
  const reply = await replyOf(client.GET('/recipes'));
  if (reply === 'unanswered') return undefined;
  if (reply !== 'unreadable' && !reply.response.ok) return undefined;
  const list = recipeListResponseSchema.safeParse(reply === 'unreadable' ? undefined : reply.data);
  if (list.success) return list.data.recipes;
  reportError?.(new CodedError(CODES.API_CONTRACT_MISMATCH));
  return undefined;
}

export type RecipeOutcome =
  | { readonly kind: 'loaded'; readonly recipe: RecipeResponse }
  /** The account has no such recipe: it never was, it was deleted, or it is someone else's. */
  | { readonly kind: 'missing' }
  | { readonly kind: 'failed' };

/** Whether the API says that the account has no such recipe. */
const isMissing = ({ error }: Reply) => apiErrorCode(error) === 'RECIPE_NOT_FOUND';

/** A recipe of whoever is signed in. */
export async function loadRecipe(
  { client, reportError }: Dependencies,
  id: string,
): Promise<RecipeOutcome> {
  const reply = await replyOf(client.GET('/recipes/{id}', { params: { path: { id } } }));
  if (reply === 'unanswered') return { kind: 'failed' };
  if (reply !== 'unreadable' && !reply.response.ok) {
    return { kind: isMissing(reply) ? 'missing' : 'failed' };
  }
  const recipe = recipeResponseSchema.safeParse(reply === 'unreadable' ? undefined : reply.data);
  if (recipe.success) return { kind: 'loaded', recipe: recipe.data };
  reportError?.(new CodedError(CODES.API_CONTRACT_MISMATCH));
  return { kind: 'failed' };
}

/** Why a recipe could not be deleted, with the texts that any screen uses. */
export type DeleteRecipeErrorId = Extract<MessageId, 'comun.sin_conexion' | 'comun.error_servidor'>;

/**
 * Deletes a recipe for good, with its photo. Nothing comes back when it is done, also when someone
 * did it first in another tab: what the person asked for is done.
 */
export async function deleteRecipe(
  { client }: Dependencies,
  id: string,
): Promise<DeleteRecipeErrorId | undefined> {
  // A 204 has no body, so the client reads none.
  const reply = await client
    .DELETE('/recipes/{id}', { params: { path: { id } } })
    .catch(() => undefined);
  if (reply === undefined) return 'comun.sin_conexion';
  return reply.response.ok || isMissing(reply) ? undefined : 'comun.error_servidor';
}
