import { z } from 'zod';

import { nextSchema } from '../page.js';
import { recipeCardSchema } from '../recipes/public-recipes.js';

/**
 * The body of `POST /collections` and of `PUT /collections/{id}`, whole each time (UXP-4). Only its
 * shape: the limits are rules of the domain, which the web checks first with the same code.
 */
export const collectionRequestSchema = z.strictObject({
  name: z.string(),
  /** Empty if nobody describes it. */
  description: z.string(),
  public: z.boolean(),
});

/** The body of `PUT /collections/{id}`. */
export const replaceCollectionRequestSchema = collectionRequestSchema.extend({
  /**
   * The recipe whose photo represents it (T7i), which counts while it is in the collection, is public and
   * has a photo. Without it, nobody chose now, and the one that there was stays.
   */
  cover: z.uuid().optional(),
});

const collectionShape = {
  id: z.string(),
  name: z.string(),
  public: z.boolean(),
  /** Every recipe that it keeps, also the ones that can no longer be seen. */
  recipeCount: z.number(),
};

/** The collections of the session, the last one created first (c1). */
export const collectionListResponseSchema = z.object({
  collections: z.array(z.object(collectionShape)),
});

/** A collection for its owner, with a page of its recipes, the last one saved first (c7). */
export const collectionResponseSchema = z.object({
  ...collectionShape,
  description: z.string(),
  recipes: z.array(
    z.object({
      id: z.string(),
      /** Null if it was deleted, or if it is someone else's and is no longer public: nobody says which. */
      recipe: recipeCardSchema
        .omit({ id: true })
        .extend({
          /** Whether it is of the session, and then it may be private. */
          own: z.boolean(),
          published: z.boolean(),
        })
        .nullable(),
    }),
  ),
  next: nextSchema,
});

/**
 * The recipes that can represent a collection, page by page: the public ones with a photo. The one that
 * does it now comes first, chosen or not, and then the last one saved first.
 */
export const collectionCoverPageResponseSchema = z.object({
  covers: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      /** Null once the account of its author was deleted. */
      alias: z.string().nullable(),
      /** The small copy. The link expires (ADR-0016). */
      photo: z.string(),
    }),
  ),
  next: nextSchema,
});

/** The same collections, and whether each one has a recipe (c4 and c5). */
export const recipeCollectionsResponseSchema = z.object({
  collections: z.array(z.object({ ...collectionShape, hasRecipe: z.boolean() })),
});

const idsSchema = z.array(z.string()).max(100);

/**
 * The body of `PATCH /recipes/{id}/collections` (UXP-5): only what changes, all of it at once. The
 * whole list would undo what another tab did meanwhile.
 */
export const saveInCollectionsRequestSchema = z.strictObject({
  /** The collections that get the recipe. */
  add: idsSchema,
  /** The ones that lose it. */
  remove: idsSchema,
  /** The name of a new one with the recipe inside. It is private and has no description. */
  create: z.string().optional(),
});

const publicCollectionShape = {
  id: z.string(),
  name: z.string(),
  /** Only the recipes that anyone can see. */
  recipeCount: z.number(),
};

const publicCollectionCardShape = {
  ...publicCollectionShape,
  /** The small copy of the photo of one of those recipes, if any has one. The link expires (ADR-0016). */
  photo: z.string().nullable(),
};

/** A public collection as anyone sees it (c11). Its recipes come from `GET /public/recipes`. */
export const publicCollectionResponseSchema = z.object({
  ...publicCollectionShape,
  /** Of its owner. */
  alias: z.string(),
  description: z.string(),
});

/** The public collections of a profile that have some public recipe (c10). */
export const publicCollectionListResponseSchema = z.object({
  collections: z.array(z.object(publicCollectionCardShape)),
});

/** Those of everyone, as Explorar lists them, with the alias of the owner of each one (ADR-0019 § 4). */
export const publicCollectionPageResponseSchema = z.object({
  collections: z.array(z.object({ ...publicCollectionCardShape, alias: z.string() })),
  next: nextSchema,
});

export type CollectionRequest = z.infer<typeof collectionRequestSchema>;
export type ReplaceCollectionRequest = z.infer<typeof replaceCollectionRequestSchema>;
export type CollectionCoverPageResponse = z.infer<typeof collectionCoverPageResponseSchema>;
export type CollectionListResponse = z.infer<typeof collectionListResponseSchema>;
export type CollectionResponse = z.infer<typeof collectionResponseSchema>;
export type RecipeCollectionsResponse = z.infer<typeof recipeCollectionsResponseSchema>;
export type SaveInCollectionsRequest = z.infer<typeof saveInCollectionsRequestSchema>;
export type PublicCollectionResponse = z.infer<typeof publicCollectionResponseSchema>;
export type PublicCollectionListResponse = z.infer<typeof publicCollectionListResponseSchema>;
export type PublicCollectionPageResponse = z.infer<typeof publicCollectionPageResponseSchema>;
