import { z } from 'zod';

/**
 * The 14 allergens of Annex II of Regulation (EU) 1169/2011, in its order, as the domain names them.
 * This package depends on no other, so a test of the API checks that both lists are the same.
 */
export const ALLERGEN_IDS = [
  'gluten',
  'crustaceans',
  'eggs',
  'fish',
  'peanuts',
  'soybeans',
  'milk',
  'nuts',
  'celery',
  'mustard',
  'sesame',
  'sulphites',
  'lupin',
  'molluscs',
] as const;

const allergensSchema = z.array(z.enum(ALLERGEN_IDS));

/** The query of `GET /ingredients`: what the person has written so far. */
export const ingredientSearchQuerySchema = z.strictObject({ q: z.string().max(80) });

/** An ingredient of the curated list, as the sheet that adds one shows it (rc10 of G2 § 16). */
export const ingredientSchema = z.object({
  name: z.string(),
  /** The other name that fitted the text, such as «palta» for Aguacate; null if it was its own. */
  matchedName: z.string().nullable(),
  /** What the recipe will declare, and nobody can take out (D-ALLERGENLOCK). */
  contains: allergensSchema,
  /** What some brands have: only a reason to read the label (D-INGLABEL). */
  mayContain: allergensSchema,
});

/** An object and not a bare list, so that the API checks it whole before it answers. */
export const ingredientSearchResponseSchema = z.object({
  ingredients: z.array(ingredientSchema),
});

export type IngredientSearchQuery = z.infer<typeof ingredientSearchQuerySchema>;
export type IngredientSearchResponse = z.infer<typeof ingredientSearchResponseSchema>;
