// What the screens of the collections ask of the API (ADR-0019). As in `recipes.ts`, every function
// resolves and never rejects: the screen says what failed with the texts of the catalog, and only a bug,
// an answer outside the contract, goes to Sentry, with its code alone.
import {
  collectionCoverPageResponseSchema,
  collectionListResponseSchema,
  collectionResponseSchema,
  publicCollectionListResponseSchema,
  publicCollectionPageResponseSchema,
  publicCollectionResponseSchema,
  recipeCollectionsResponseSchema,
  type CollectionCoverPageResponse,
  type CollectionListResponse,
  type CollectionRequest,
  type CollectionResponse,
  type PublicCollectionListResponse,
  type PublicCollectionPageResponse,
  type PublicCollectionResponse,
  type RecipeCollectionsResponse,
  type ReplaceCollectionRequest,
  type SaveInCollectionsRequest,
} from '@cocotta/contracts';

import { apiErrorCode } from '../../shared/api/api-error-code';
import type { ApiClient } from '../../shared/api/client';
import { publicDeadline, replyOf, type Reply } from '../../shared/api/reply';
import { CodedError } from '../../shared/errors/coded-error';
import { CODES } from '../../shared/errors/codes';
import type { MessageId } from '../../shared/i18n/message-ids';
import type { ReportHandledError } from '../../shared/observability/report-errors';
import { retryAfterOf } from '../recipes/wait-values';

export interface Dependencies {
  /** The client of the page, which signs each request with the token of the session. */
  readonly client: ApiClient;
  /** Where a bug goes, to Sentry. Absent in a build without it. */
  readonly reportError?: ReportHandledError | undefined;
}

/** A collection of the list. */
export type CollectionSummary = CollectionListResponse['collections'][number];

/** A collection, and whether a recipe is in it. */
export type CollectionOfRecipe = RecipeCollectionsResponse['collections'][number];

/** Why something was not done, with the texts that any of these screens uses. */
export type CollectionErrorId = Extract<
  MessageId,
  | 'comun.sin_conexion'
  | 'comun.error_servidor'
  | 'comun.demasiado_rapido'
  | 'coleccion.error.cuota'
  | 'coleccion.guardar.sin_conexion'
  | 'coleccion.guardar.sin_conexion.cerrada'
  | 'coleccion.guardar.error.receta'
  | 'coleccion.guardar.error.coleccion'
>;

export interface CollectionFailure {
  readonly errorId: CollectionErrorId;
  /** The seconds of `Retry-After`, when the API says when to try again. */
  readonly retryAfter?: number | undefined;
  /** The names of the collections that are no longer there, when the page knows which. */
  readonly gone?: readonly string[] | undefined;
}

type Answer<Body> =
  | { readonly ok: true; readonly body: Body }
  | { readonly ok: false; readonly code: string; readonly failure: CollectionFailure };

const REFUSALS: Partial<Record<string, CollectionErrorId>> = {
  REQUESTS_TOO_FAST: 'comun.demasiado_rapido',
  COLLECTIONS_DAILY_FULL: 'coleccion.error.cuota',
  RECIPE_NOT_FOUND: 'coleccion.guardar.error.receta',
  COLLECTION_NOT_FOUND: 'coleccion.guardar.error.coleccion',
};

const NOT_FOUND = 'COLLECTION_NOT_FOUND';

/** The answer of a request, checked against the contract of what it should bring. */
async function answerOf<Body>(
  reportError: ReportHandledError | undefined,
  call: Promise<Reply>,
  schema: { safeParse: (data: unknown) => { success: true; data: Body } | { success: false } },
): Promise<Answer<Body>> {
  const refused = (code: string, failure: CollectionFailure) =>
    ({ ok: false, code, failure }) as const;
  const reply = await replyOf(call);
  if (reply === 'unanswered') return refused(reply, { errorId: 'comun.sin_conexion' });
  if (reply !== 'unreadable' && !reply.response.ok) {
    const code = apiErrorCode(reply.error);
    return refused(code, {
      errorId: REFUSALS[code] ?? 'comun.error_servidor',
      retryAfter: retryAfterOf(reply.response),
    });
  }
  const body = schema.safeParse(reply === 'unreadable' ? undefined : reply.data);
  if (body.success) return { ok: true, body: body.data };
  reportError?.(new CodedError(CODES.API_CONTRACT_MISMATCH));
  return refused(CODES.API_CONTRACT_MISMATCH, { errorId: 'comun.error_servidor' });
}

/** The collections of whoever is signed in, the last one created first, or nothing if it failed. */
export async function loadCollections({
  client,
  reportError,
}: Dependencies): Promise<readonly CollectionSummary[] | undefined> {
  const answer = await answerOf(
    reportError,
    client.GET('/collections'),
    collectionListResponseSchema,
  );
  return answer.ok ? answer.body.collections : undefined;
}

export type CollectionOutcome =
  | { readonly kind: 'loaded'; readonly collection: CollectionResponse }
  /** The account has no such collection: it never was, it was deleted, or it is someone else's. */
  | { readonly kind: 'missing' }
  | { readonly kind: 'failed' };

/**
 * A collection of whoever is signed in, with a page of its recipes. `after` is the `next` of the page
 * before.
 */
export async function loadCollection(
  { client, reportError }: Dependencies,
  id: string,
  after?: string,
): Promise<CollectionOutcome> {
  const query = after === undefined ? {} : { after };
  const answer = await answerOf(
    reportError,
    client.GET('/collections/{id}', { params: { path: { id }, query } }),
    collectionResponseSchema,
  );
  if (answer.ok) return { kind: 'loaded', collection: answer.body };
  return { kind: answer.code === NOT_FOUND ? 'missing' : 'failed' };
}

/** A page of the recipes that can represent a collection of whoever is signed in, or nothing if it failed. */
export async function loadCovers(
  { client, reportError }: Dependencies,
  id: string,
  after: string | undefined,
): Promise<CollectionCoverPageResponse | undefined> {
  const query = after === undefined ? {} : { after };
  const answer = await answerOf(
    reportError,
    client.GET('/collections/{id}/covers', { params: { path: { id }, query } }),
    collectionCoverPageResponseSchema,
  );
  return answer.ok ? answer.body : undefined;
}

export type PublicCollectionOutcome =
  | { readonly kind: 'loaded'; readonly collection: PublicCollectionResponse }
  /** Nobody can see it: it is private or has no public recipe, it was deleted or it never was (ADR-0019). */
  | { readonly kind: 'missing' }
  | { readonly kind: 'failed' };

/** A public collection as anyone sees it, without its recipes, which `loadPublicRecipes` brings. */
export async function loadPublicCollection(
  { client, reportError }: Dependencies,
  id: string,
): Promise<PublicCollectionOutcome> {
  const answer = await answerOf(
    reportError,
    client.GET('/public/collections/{id}', { params: { path: { id } }, signal: publicDeadline() }),
    publicCollectionResponseSchema,
  );
  if (answer.ok) return { kind: 'loaded', collection: answer.body };
  return { kind: answer.code === NOT_FOUND ? 'missing' : 'failed' };
}

/** A public collection in the list of a profile. */
export type PublicCollectionSummary = PublicCollectionListResponse['collections'][number];

/** The public collections of an alias that have something to show, or nothing if it failed. */
export async function loadPublicCollectionsOf(
  { client, reportError }: Dependencies,
  alias: string,
): Promise<readonly PublicCollectionSummary[] | undefined> {
  const answer = await answerOf(
    reportError,
    client.GET('/public/profiles/{alias}/collections', {
      params: { path: { alias } },
      signal: publicDeadline(),
    }),
    publicCollectionListResponseSchema,
  );
  return answer.ok ? answer.body.collections : undefined;
}

/** A page of the public collections of everyone, the last one created first, or nothing if it failed. */
export async function loadPublicCollections(
  { client, reportError }: Dependencies,
  after: string | undefined,
): Promise<PublicCollectionPageResponse | undefined> {
  const answer = await answerOf(
    reportError,
    client.GET('/public/collections', {
      params: { query: after === undefined ? {} : { after } },
      signal: publicDeadline(),
    }),
    publicCollectionPageResponseSchema,
  );
  return answer.ok ? answer.body : undefined;
}

export type SaveCollectionOutcome =
  | { readonly kind: 'saved'; readonly id: string }
  | { readonly kind: 'missing' }
  | { readonly kind: 'failed'; readonly failure: CollectionFailure };

/**
 * Creates a collection, or changes the whole of the one with that `id` (UXP-4). Only one that is there
 * can have a recipe chosen for its photo.
 */
export async function saveCollection(
  { client, reportError }: Dependencies,
  ...[id, collection]: [undefined, CollectionRequest] | [string, ReplaceCollectionRequest]
): Promise<SaveCollectionOutcome> {
  const answer = await answerOf(
    reportError,
    id === undefined
      ? client.POST('/collections', { body: collection })
      : client.PUT('/collections/{id}', { params: { path: { id } }, body: collection }),
    collectionResponseSchema,
  );
  if (answer.ok) return { kind: 'saved', id: answer.body.id };
  return answer.code === NOT_FOUND
    ? { kind: 'missing' }
    : { kind: 'failed', failure: answer.failure };
}

/**
 * Deletes a collection, and none of its recipes. Nothing comes back when it is done, also when someone
 * did it first in another tab: what the person asked for is done.
 */
export async function deleteCollection(
  { client }: Dependencies,
  id: string,
): Promise<CollectionFailure | undefined> {
  // A 204 has no body, so the client reads none.
  const reply = await replyOf(client.DELETE('/collections/{id}', { params: { path: { id } } }));
  if (reply === 'unanswered') return { errorId: 'comun.sin_conexion' };
  if (reply === 'unreadable' || reply.response.ok) return undefined;
  const code = apiErrorCode(reply.error);
  if (code === NOT_FOUND) return undefined;
  return { errorId: REFUSALS[code] ?? 'comun.error_servidor' };
}

/** The collections, and which ones have a recipe, or nothing if it failed. */
export async function loadCollectionsOf(
  { client, reportError }: Dependencies,
  recipeId: string,
): Promise<readonly CollectionOfRecipe[] | undefined> {
  const answer = await answerOf(
    reportError,
    client.GET('/recipes/{id}/collections', { params: { path: { id: recipeId } } }),
    recipeCollectionsResponseSchema,
  );
  return answer.ok ? answer.body.collections : undefined;
}

export type SaveInCollectionsOutcome =
  | { readonly ok: true; readonly collections: readonly CollectionOfRecipe[] }
  | {
      readonly ok: false;
      readonly failure: CollectionFailure;
      /** One of the collections is no longer there: the list that the person sees is not the one of now. */
      readonly stale: boolean;
    };

/** Puts a recipe in some collections and takes it out of others, all of it or nothing (UXP-5). */
export async function saveInCollections(
  { client, reportError }: Dependencies,
  recipeId: string,
  changes: SaveInCollectionsRequest,
): Promise<SaveInCollectionsOutcome> {
  const answer = await answerOf(
    reportError,
    client.PATCH('/recipes/{id}/collections', {
      params: { path: { id: recipeId } },
      body: changes,
    }),
    recipeCollectionsResponseSchema,
  );
  if (answer.ok) return { ok: true, collections: answer.body.collections };
  // What the person has done here is choose, and not write.
  const failure: CollectionFailure =
    answer.failure.errorId === 'comun.sin_conexion'
      ? { errorId: 'coleccion.guardar.sin_conexion' }
      : answer.failure;
  return { ok: false, failure, stale: answer.code === NOT_FOUND };
}
