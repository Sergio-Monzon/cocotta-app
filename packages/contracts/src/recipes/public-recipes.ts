import { z } from 'zod';

import { allergenDeclarationSchema, DIFFICULTY_IDS, recipeResponseSchema } from './recipes.js';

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
  /** The `next` of the answer before, as it came. */
  after: z
    .string()
    .regex(/^\d{1,16}_[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/)
    .optional(),
});

/** The alias of who published it, or null if that account was deleted: «Usuario eliminado». */
const authorSchema = z.string().nullable();

/** A public recipe as its card shows it (h1 to h4). */
export const publicRecipeListResponseSchema = z.object({
  recipes: z.array(
    z.object({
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
    }),
  ),
  /** For the `after` of the next request, or null if there are no more. */
  next: z.string().nullable(),
});

/** A public recipe as anyone sees it (r1 and r3). It never says which account it is from. */
export const publicRecipeResponseSchema = recipeResponseSchema
  .omit({ published: true })
  .extend({ alias: authorSchema });

/** The public profile of an alias (u1): only of who has published something. */
export const publicProfileResponseSchema = z.object({
  alias: z.string(),
  recipeCount: z.number(),
});

export type PublicRecipesQuery = z.infer<typeof publicRecipesQuerySchema>;
export type PublicRecipeListResponse = z.infer<typeof publicRecipeListResponseSchema>;
export type PublicRecipeResponse = z.infer<typeof publicRecipeResponseSchema>;
export type PublicProfileResponse = z.infer<typeof publicProfileResponseSchema>;
