import { z } from 'zod';

import { ALLERGEN_IDS } from './ingredients.js';

/** The units of an ingredient (D-INGLINE), as the domain names them: a test of the API checks it. */
export const UNIT_IDS = [
  'g',
  'kg',
  'ml',
  'l',
  'tablespoon',
  'teaspoon',
  'cup',
  'unit',
  'clove',
  'pinch',
  'to_taste',
] as const;

/** The levels of difficulty, which the author chooses (D-DIFFICULTYAUTHOR). */
export const DIFFICULTY_IDS = ['easy', 'medium', 'hard'] as const;

const allergensSchema = z.array(z.enum(ALLERGEN_IDS));

const lineShape = {
  name: z.string(),
  quantity: z.number().nullable(),
  unit: z.enum(UNIT_IDS).nullable(),
  note: z.string(),
  /** The ones that the author gives to an ingredient that the list does not know (D-INGALLERGENS). */
  addedAllergens: allergensSchema,
};

const recipeShape = {
  title: z.string(),
  steps: z.array(z.string()),
  servings: z.number().nullable(),
  activeMinutes: z.number().nullable(),
  totalMinutes: z.number().nullable(),
  difficulty: z.enum(DIFFICULTY_IDS).nullable(),
  /** Empty if nobody describes the photo. */
  photoAlt: z.string(),
};

/**
 * The whole recipe, for `POST /recipes` and `PUT /recipes/{id}`. Only its shape: the limits are
 * rules of the domain, which the web checks first with the same code (ADR-0015).
 */
export const recipeRequestSchema = z.strictObject({
  ...recipeShape,
  ingredients: z.array(z.strictObject(lineShape)),
});

/**
 * What a recipe declares. Two states with a name each, and no boolean that could be read as «it has
 * none» (D-ALLERGENLOCK).
 */
export const allergenDeclarationSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('declared'), allergens: allergensSchema }),
  z.object({ status: z.literal('not_declared') }),
]);

/** A recipe as its page and its form need it (rc4 to rc9 of G2 § 16). */
export const recipeResponseSchema = z.object({
  id: z.string(),
  ...recipeShape,
  ingredients: z.array(
    z.object({
      ...lineShape,
      /** Whether the list knows it. If not, nobody knows which allergens it has. */
      linked: z.boolean(),
      contains: allergensSchema,
      mayContain: allergensSchema,
    }),
  ),
  allergens: allergenDeclarationSchema,
  /** Links that work for an hour at most, and are other ones in a later answer (D-PHOTOS). */
  photo: z.object({ large: z.string(), small: z.string() }).nullable(),
});

/** «Mis recetas» (rc1 of G2 § 16). An object, so that the API checks it whole. */
export const recipeListResponseSchema = z.object({
  recipes: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      totalMinutes: z.number().nullable(),
      difficulty: z.enum(DIFFICULTY_IDS).nullable(),
      hasSteps: z.boolean(),
      /** The link to the small copy. */
      photo: z.string().nullable(),
    }),
  ),
});

export type RecipeRequest = z.infer<typeof recipeRequestSchema>;
export type RecipeResponse = z.infer<typeof recipeResponseSchema>;
export type RecipeListResponse = z.infer<typeof recipeListResponseSchema>;
