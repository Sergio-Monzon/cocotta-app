import { z } from 'zod';

import { ALLERGEN_IDS } from './ingredients.js';
import { allergenDeclarationSchema, DIFFICULTY_IDS, recipeResponseSchema } from './recipes.js';

/** Where a page starts: the `next` of the answer before, as it came. */
const cursorSchema = z.string().regex(/^\d{1,16}_[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/);

/**
 * The query of `GET /public/recipes` (ADR-0018). Each part narrows the list, and all of them count at
 * once. The most recent recipes come first, twenty at most in each answer.
 */
export const publicRecipesQuerySchema = z.strictObject({
  /** Only those ready in these minutes or fewer. One that does not say its time is left out. */
  maxMinutes: z
    .string()
    .regex(/^[1-9]\d{0,3}$/)
    .transform(Number)
    .optional(),
  /** Only those of this alias, without its «@». */
  alias: z.string().max(80).optional(),
  /** Only those of this public collection. */
  collection: z.string().max(80).optional(),
  /** The `next` of the answer before, as it came. */
  after: cursorSchema.optional(),
});

/** The longest text of a search, for the field of the web too. */
export const RECIPE_SEARCH_MAX_LENGTH = 80;

/** The alias of who published it, or null if that account was deleted: «Usuario eliminado». */
const authorSchema = z.string().nullable();

/** A public recipe as its card shows it (h1 to h4). */
export const recipeCardSchema = z.object({
  id: z.string(),
  title: z.string(),
  alias: authorSchema,
  totalMinutes: z.number().nullable(),
  difficulty: z.enum(DIFFICULTY_IDS).nullable(),
  /** The link to the small copy. */
  photo: z.string().nullable(),
  allergens: allergenDeclarationSchema,
  /** How many ingredients the list does not know. With one, there can be more allergens. */
  unknownIngredients: z.number(),
});

export const publicRecipeListResponseSchema = z.object({
  recipes: z.array(recipeCardSchema),
  /** For the `after` of the next request, or null if there are no more. */
  next: z.string().nullable(),
});

/**
 * The body of `POST /public/recipes/search` (MKT-2). Everything counts at once. It goes in the body and
 * not in the address, because the server keeps the address of each request in its logs, and the
 * allergens that someone leaves out can say something about their health.
 */
export const recipeSearchRequestSchema = z.strictObject({
  /** As the person writes it. Without it, or empty, every recipe. */
  text: z.string().max(RECIPE_SEARCH_MAX_LENGTH).optional(),
  maxMinutes: z.int().min(1).max(9999).optional(),
  /** Any of these levels. Without any, all of them. */
  difficulties: z.array(z.enum(DIFFICULTY_IDS)).max(DIFFICULTY_IDS.length).optional(),
  /**
   * Leaves out the recipes that have any of these, and the ones with an ingredient that the list does
   * not know (ADR-0015). Those that are left may still have them, by the brand of a product.
   */
  excludedAllergens: z.array(z.enum(ALLERGEN_IDS)).max(ALLERGEN_IDS.length).optional(),
  after: cursorSchema.optional(),
});

/** The same cards as the list, and how many recipes there are in every page together. */
export const recipeSearchResponseSchema = publicRecipeListResponseSchema.extend({
  total: z.number(),
});

/** A public recipe as anyone sees it (r1 and r3). It never says which account it is from. */
export const publicRecipeResponseSchema = recipeResponseSchema
  .omit({ published: true })
  .extend({ alias: authorSchema });

/** The public profile of an alias (u1): only of who has published a recipe or a collection. */
export const publicProfileResponseSchema = z.object({
  alias: z.string(),
  recipeCount: z.number(),
});

export type PublicRecipesQuery = z.infer<typeof publicRecipesQuerySchema>;
export type PublicRecipeListResponse = z.infer<typeof publicRecipeListResponseSchema>;
export type RecipeSearchRequest = z.infer<typeof recipeSearchRequestSchema>;
export type RecipeSearchResponse = z.infer<typeof recipeSearchResponseSchema>;
export type PublicRecipeResponse = z.infer<typeof publicRecipeResponseSchema>;
export type PublicProfileResponse = z.infer<typeof publicProfileResponseSchema>;
