// What the screens of the recipes ask of the API (G2 § 16, ADR-0015). Every function resolves and
// never rejects: the screen says what failed with the texts of the catalog, and only a bug, an answer
// outside the contract, goes to Sentry, with its code alone. A 401 also ends the session, so c15
// takes the place of the screen (ADR-0011).
import {
  ingredientSearchResponseSchema,
  publicProfileResponseSchema,
  publicRecipeListResponseSchema,
  publicRecipeResponseSchema,
  recipeListResponseSchema,
  recipeResponseSchema,
  recipeSearchResponseSchema,
  type PublicProfileResponse,
  type PublicRecipeListResponse,
  type PublicRecipeResponse,
  type RecipeListResponse,
  type RecipeRequest,
  type RecipeResponse,
  type RecipeSearchRequest,
  type RecipeSearchResponse,
  type PublishRecipeRequest,
} from '@cocotta/contracts';

import { apiErrorCode } from '../../shared/api/api-error-code';
import type { ApiClient } from '../../shared/api/client';
import { CodedError } from '../../shared/errors/coded-error';
import { CODES } from '../../shared/errors/codes';
import type { MessageId } from '../../shared/i18n/message-ids';
import type { ReportHandledError } from '../../shared/observability/report-errors';
import { retryAfterOf } from './wait-values';
import type { FoundIngredient } from './recipe-draft';

interface Dependencies {
  /** The client of the page, which signs each request with the token of the session. */
  readonly client: ApiClient;
  /** Where a bug goes, to Sentry. Absent in a build without it. */
  readonly reportError?: ReportHandledError | undefined;
}

/** A recipe of the list. */
export type RecipeSummary = RecipeListResponse['recipes'][number];

/** A public recipe as its card shows it. */
export type PublicRecipeSummary = PublicRecipeListResponse['recipes'][number];

/** A page of a list of them, and where the next one starts, if there is any. */
export type PublicRecipePage = PublicRecipeListResponse;

/**
 * How long a request for what is public may take, the API starting from zero on Cloud Run included.
 * Without it, a page could say that it loads forever, with no way to try again.
 */
const PUBLIC_DEADLINE_MS = 15_000;
const deadline = () => AbortSignal.timeout(PUBLIC_DEADLINE_MS);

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

export type PublicRecipeOutcome =
  | { readonly kind: 'loaded'; readonly recipe: PublicRecipeResponse }
  /** Nobody can see it: it is private, it was deleted or it never was (ADR-0018). */
  | { readonly kind: 'missing' }
  | { readonly kind: 'failed' };

/** A recipe that its author published, as anyone sees it, with a session or without it. */
export async function loadPublicRecipe(
  { client, reportError }: Dependencies,
  id: string,
): Promise<PublicRecipeOutcome> {
  const reply = await replyOf(
    client.GET('/public/recipes/{id}', { params: { path: { id } }, signal: deadline() }),
  );
  if (reply === 'unanswered') return { kind: 'failed' };
  if (reply !== 'unreadable' && !reply.response.ok) {
    return { kind: isMissing(reply) ? 'missing' : 'failed' };
  }
  const recipe = publicRecipeResponseSchema.safeParse(
    reply === 'unreadable' ? undefined : reply.data,
  );
  if (recipe.success) return { kind: 'loaded', recipe: recipe.data };
  reportError?.(new CodedError(CODES.API_CONTRACT_MISMATCH));
  return { kind: 'failed' };
}

/** Which public recipes a list asks for. Each part narrows it. */
interface PublicRecipesQuery {
  readonly alias?: string | undefined;
  readonly maxMinutes?: number | undefined;
  /** The `next` of the page before. */
  readonly after?: string | undefined;
}

/** A page of the recipes of a search, and how many there are in all of them, or nothing if it failed. */
export async function searchPublicRecipes(
  { client, reportError }: Dependencies,
  search: RecipeSearchRequest,
): Promise<RecipeSearchResponse | undefined> {
  const reply = await replyOf(
    client.POST('/public/recipes/search', { body: search, signal: deadline() }),
  );
  if (reply === 'unanswered') return undefined;
  if (reply !== 'unreadable' && !reply.response.ok) return undefined;
  const page = recipeSearchResponseSchema.safeParse(
    reply === 'unreadable' ? undefined : reply.data,
  );
  if (page.success) return page.data;
  reportError?.(new CodedError(CODES.API_CONTRACT_MISMATCH));
  return undefined;
}

/** A page of what anyone published, the last one first, or nothing if it failed. */
export async function loadPublicRecipes(
  { client, reportError }: Dependencies,
  { alias, maxMinutes, after }: PublicRecipesQuery = {},
): Promise<PublicRecipePage | undefined> {
  const query = {
    ...(alias === undefined ? {} : { alias }),
    ...(maxMinutes === undefined ? {} : { maxMinutes: String(maxMinutes) }),
    ...(after === undefined ? {} : { after }),
  };
  const reply = await replyOf(
    client.GET('/public/recipes', { params: { query }, signal: deadline() }),
  );
  if (reply === 'unanswered') return undefined;
  if (reply !== 'unreadable' && !reply.response.ok) return undefined;
  const list = publicRecipeListResponseSchema.safeParse(
    reply === 'unreadable' ? undefined : reply.data,
  );
  if (list.success) return list.data;
  reportError?.(new CodedError(CODES.API_CONTRACT_MISMATCH));
  return undefined;
}

export type ProfileOutcome =
  | { readonly kind: 'loaded'; readonly profile: PublicProfileResponse }
  /** Nobody has that alias, or whoever has it published nothing. */
  | { readonly kind: 'missing' }
  | { readonly kind: 'failed' };

/** The public profile of an alias, without its «@». */
export async function loadProfile(
  { client, reportError }: Dependencies,
  alias: string,
): Promise<ProfileOutcome> {
  const reply = await replyOf(
    client.GET('/public/profiles/{alias}', { params: { path: { alias } }, signal: deadline() }),
  );
  if (reply === 'unanswered') return { kind: 'failed' };
  if (reply !== 'unreadable' && !reply.response.ok) {
    return { kind: apiErrorCode(reply.error) === 'PROFILE_NOT_FOUND' ? 'missing' : 'failed' };
  }
  const profile = publicProfileResponseSchema.safeParse(
    reply === 'unreadable' ? undefined : reply.data,
  );
  if (profile.success) return { kind: 'loaded', profile: profile.data };
  reportError?.(new CodedError(CODES.API_CONTRACT_MISMATCH));
  return { kind: 'failed' };
}

/** Why a recipe could not be saved or deleted, with the texts that any screen uses. */
export type RecipeErrorId = Extract<
  MessageId,
  | 'comun.sin_conexion'
  | 'comun.error_servidor'
  | 'comun.demasiado_rapido'
  | 'receta.form.error.cuota'
>;

/** The refusals that waiting puts right (D-RATELIMIT, ADR-0017): nothing is wrong with the recipe. */
const WAIT_REFUSALS: Partial<Record<string, RecipeErrorId>> = {
  REQUESTS_TOO_FAST: 'comun.demasiado_rapido',
  RECIPES_DAILY_FULL: 'receta.form.error.cuota',
};

/**
 * Deletes a recipe for good, with its photo. Nothing comes back when it is done, also when someone
 * did it first in another tab: what the person asked for is done.
 */
export async function deleteRecipe(
  { client }: Dependencies,
  id: string,
): Promise<RecipeErrorId | undefined> {
  // A 204 has no body, so the client reads none.
  const reply = await client
    .DELETE('/recipes/{id}', { params: { path: { id } } })
    .catch(() => undefined);
  if (reply === undefined) return 'comun.sin_conexion';
  if (reply.response.ok || isMissing(reply)) return undefined;
  return WAIT_REFUSALS[apiErrorCode(reply.error)] ?? 'comun.error_servidor';
}

/** The ingredients of the curated list that fit what a person writes, or nothing if it failed. */
export async function searchIngredients(
  { client, reportError }: Dependencies,
  text: string,
): Promise<readonly FoundIngredient[] | undefined> {
  const reply = await replyOf(client.GET('/ingredients', { params: { query: { q: text } } }));
  if (reply === 'unanswered') return undefined;
  if (reply !== 'unreadable' && !reply.response.ok) return undefined;
  const found = ingredientSearchResponseSchema.safeParse(
    reply === 'unreadable' ? undefined : reply.data,
  );
  if (found.success) return found.data.ingredients;
  reportError?.(new CodedError(CODES.API_CONTRACT_MISMATCH));
  return undefined;
}

export type SaveRecipeOutcome =
  | { readonly kind: 'saved'; readonly recipe: RecipeResponse }
  /** The recipe to change is no longer there, as when it was deleted in another tab. */
  | { readonly kind: 'missing' }
  /**
   * A public recipe that lacks something, or whose ingredients or allergens nobody reviewed as they are
   * now (ADR-0018): another tab changed it.
   */
  | { readonly kind: 'conflict' }
  /** With the seconds of `Retry-After`, when the API says when to try again. */
  | {
      readonly kind: 'failed';
      readonly errorId: RecipeErrorId;
      readonly retryAfter?: number | undefined;
    };

/** The refusals of a public recipe that is not as this page read it (ADR-0018 § 2). */
const CONFLICTS: readonly string[] = [
  'RECIPE_NOT_PUBLISHABLE',
  'ALLERGENS_NOT_REVIEWED',
  'RECIPE_CHANGED',
];

/**
 * Saves a recipe whole: a new one without `id`, or the changes of the one that has it. The form checks
 * it first with the same rules (ADR-0015), so an API that finds it wrong is a bug of one of the two.
 * `reviewed` says that the author reviewed its allergens, which a public one needs when they change.
 */
export async function saveRecipe(
  { client, reportError }: Dependencies,
  id: string | undefined,
  recipe: RecipeRequest,
  reviewed = false,
): Promise<SaveRecipeOutcome> {
  const reply = await replyOf(
    id === undefined
      ? client.POST('/recipes', { body: recipe })
      : client.PUT('/recipes/{id}', {
          params: { path: { id } },
          body: reviewed ? { ...recipe, allergensReviewed: true } : recipe,
        }),
  );
  if (reply === 'unanswered') return { kind: 'failed', errorId: 'comun.sin_conexion' };
  if (reply !== 'unreadable' && !reply.response.ok) {
    if (isMissing(reply)) return { kind: 'missing' };
    if (CONFLICTS.includes(apiErrorCode(reply.error))) return { kind: 'conflict' };
    const wait = WAIT_REFUSALS[apiErrorCode(reply.error)];
    if (wait !== undefined) {
      return { kind: 'failed', errorId: wait, retryAfter: retryAfterOf(reply.response) };
    }
    if (reply.response.status === 400) reportError?.(new CodedError(CODES.API_CONTRACT_MISMATCH));
    return { kind: 'failed', errorId: 'comun.error_servidor' };
  }
  const saved = recipeResponseSchema.safeParse(reply === 'unreadable' ? undefined : reply.data);
  if (saved.success) return { kind: 'saved', recipe: saved.data };
  reportError?.(new CodedError(CODES.API_CONTRACT_MISMATCH));
  return { kind: 'failed', errorId: 'comun.error_servidor' };
}

export type PublishOutcome =
  | { readonly kind: 'published'; readonly recipe: RecipeResponse }
  | { readonly kind: 'missing' }
  | { readonly kind: 'conflict' }
  /** Nobody can tell whether it is public now: no answer came, or one that does not say it. */
  | { readonly kind: 'unknown' }
  | {
      readonly kind: 'failed';
      readonly errorId: RecipeErrorId | 'receta.publicar.error';
    };

/**
 * Makes a saved recipe public, with what its author reviewed (D-ALLERGENCHECK). The allergens that they
 * have just said go with it, so that it is never public without them.
 */
export async function publishRecipe(
  { client, reportError }: Dependencies,
  id: string,
  ingredients: PublishRecipeRequest['ingredients'],
): Promise<PublishOutcome> {
  const reply = await replyOf(
    client.PUT('/recipes/{id}/publication', {
      params: { path: { id } },
      body: { allergensReviewed: true, ingredients },
    }),
  );
  if (reply === 'unanswered') return { kind: 'unknown' };
  if (reply !== 'unreadable' && !reply.response.ok) {
    const code = apiErrorCode(reply.error);
    if (isMissing(reply)) return { kind: 'missing' };
    if (CONFLICTS.includes(code)) return { kind: 'conflict' };
    // Not our API, but something before it, which does not know what our API did.
    if (code === CODES.API_ERROR_STATUS && reply.response.status >= 500) return { kind: 'unknown' };
    return { kind: 'failed', errorId: WAIT_REFUSALS[code] ?? 'receta.publicar.error' };
  }
  const published = recipeResponseSchema.safeParse(reply === 'unreadable' ? undefined : reply.data);
  if (published.success) return { kind: 'published', recipe: published.data };
  reportError?.(new CodedError(CODES.API_CONTRACT_MISMATCH));
  return { kind: 'unknown' };
}

/** Makes a recipe private again. One that already was is `done` too. */
export async function unpublishRecipe(
  { client }: Dependencies,
  id: string,
): Promise<'done' | 'missing' | 'failed'> {
  // A 204 has no body, so the client reads none.
  const reply = await client
    .DELETE('/recipes/{id}/publication', { params: { path: { id } } })
    .catch(() => undefined);
  if (reply === undefined) return 'failed';
  if (reply.response.ok) return 'done';
  return isMissing(reply) ? 'missing' : 'failed';
}

/** Why a photo was not stored or taken out: the first three are about the photo itself. */
export type PhotoErrorId = Extract<
  MessageId,
  | 'receta.form.foto.error.formato'
  | 'receta.form.foto.error.tamano'
  | 'receta.form.foto.error.abrir'
  | 'receta.form.foto.error.cuota'
  | 'receta.form.foto.error.subir'
  | 'receta.form.foto.error.quitar'
>;

/** Why a photo was not stored or taken out, with the seconds of `Retry-After` if the API said them. */
export interface PhotoRefusal {
  readonly errorId: PhotoErrorId;
  readonly retryAfter?: number | undefined;
}

/** The text of each refusal of the API that is about the photo itself (ADR-0016). */
const PHOTO_REFUSALS: Partial<Record<string, PhotoErrorId>> = {
  PHOTO_FORMAT_UNSUPPORTED: 'receta.form.foto.error.formato',
  PHOTO_TOO_LARGE: 'receta.form.foto.error.tamano',
  PHOTO_UNREADABLE: 'receta.form.foto.error.abrir',
  // Not about the photo, but the photo field is where the person sees it (D-RATELIMIT).
  PHOTOS_DAILY_FULL: 'receta.form.foto.error.cuota',
};

/**
 * Gives a saved recipe its photo, or takes out the one it has with `null`. Gives back why not, or
 * nothing. The file goes as it is, as the whole body: the API makes its own copies of it, without what
 * it hides (D-PHOTOS).
 */
export async function savePhoto(
  { client }: Dependencies,
  id: string,
  photo: File | null,
): Promise<PhotoRefusal | undefined> {
  const params = { path: { id } };
  const reply = await (
    photo === null
      ? client.DELETE('/recipes/{id}/photo', { params })
      : client.PUT('/recipes/{id}/photo', {
          params,
          // The contract can only say that it is binary, which the types read as a text.
          body: photo as unknown as string,
          bodySerializer: (body) => body as unknown as File,
          headers: { 'content-type': 'application/octet-stream' },
          // What matters is that it was stored: the page of the recipe asks for its links.
          parseAs: 'stream',
        })
  ).catch(() => undefined);
  if (reply?.response.ok === true) return undefined;
  if (photo === null) return { errorId: 'receta.form.foto.error.quitar' };
  return {
    errorId: PHOTO_REFUSALS[apiErrorCode(reply?.error)] ?? 'receta.form.foto.error.subir',
    retryAfter: reply === undefined ? undefined : retryAfterOf(reply.response),
  };
}
