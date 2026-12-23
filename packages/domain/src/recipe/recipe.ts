/**
 * What a person writes in a recipe, tidied and checked (UXP-1, D-RECIPELIMITS and D-INGLINE).
 *
 * A private recipe can be saved halfway: only the title and one ingredient are required. Publishing
 * asks for more (`publication.ts`). The violations come all at once, each with its place, so that the form
 * shows every one in its field.
 */
import { ALLERGENS, type Allergen } from '../allergens/allergens.js';
import { lengthOf, tidyLine, tidyParagraphs } from './recipe-text.js';

export const UNITS = [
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

export type Unit = (typeof UNITS)[number];

/** The author chooses it (D-DIFFICULTYAUTHOR): nothing computes it. */
export const DIFFICULTIES = ['easy', 'medium', 'hard'] as const;

export type Difficulty = (typeof DIFFICULTIES)[number];

/** D-RECIPELIMITS. Lengths in characters, and times in minutes. */
export const RECIPE_LIMITS = {
  title: { min: 3, max: 80 },
  ingredients: 50,
  ingredientName: 80,
  ingredientNote: 100,
  quantity: 99_999,
  steps: 40,
  step: 1000,
  servings: 50,
  activeMinutes: 24 * 60,
  totalMinutes: 7 * 24 * 60,
  photoAlt: 200,
} as const;

export interface IngredientLine {
  /** As the person chose or wrote it, also when it is another name of a listed ingredient. */
  readonly name: string;
  /** Above 0, with two decimals at most. */
  readonly quantity: number | null;
  /** Every unit needs a quantity, except `to_taste`, which takes none. */
  readonly unit: Unit | null;
  readonly note: string;
  /** What the author says that it has, because the list does not know it (D-INGALLERGENS). */
  readonly addedAllergens: readonly Allergen[];
}

export interface RecipeFields {
  readonly title: string;
  readonly ingredients: readonly IngredientLine[];
  readonly steps: readonly string[];
  readonly servings: number | null;
  readonly activeMinutes: number | null;
  readonly totalMinutes: number | null;
  readonly difficulty: Difficulty | null;
  /** Empty if nobody describes the photo: the page then names it after the recipe. */
  readonly photoAlt: string;
}

type TextViolation = 'missing' | 'too_short' | 'too_long';

export type RecipeViolation =
  | { readonly field: 'title'; readonly violation: TextViolation }
  | { readonly field: 'ingredients'; readonly violation: 'missing' | 'too_many' }
  | {
      readonly field: 'ingredients';
      /** The place of the ingredient, from 0, as it arrived. */
      readonly index: number;
      readonly part: 'name' | 'quantity' | 'note';
      readonly violation: 'missing' | 'too_long' | 'out_of_range' | 'not_allowed';
    }
  | { readonly field: 'steps'; readonly violation: 'too_many' }
  | { readonly field: 'steps'; readonly index: number; readonly violation: 'too_long' }
  | {
      readonly field: 'servings' | 'activeMinutes' | 'totalMinutes';
      readonly violation: 'out_of_range' | 'less_than_active';
    }
  | { readonly field: 'photoAlt'; readonly violation: 'too_long' };

export type RecipeResult =
  | { readonly ok: true; readonly recipe: RecipeFields }
  | { readonly ok: false; readonly violations: readonly RecipeViolation[] };

/** A whole number from 1 to `max`. */
function isCount(value: number, max: number): boolean {
  return Number.isInteger(value) && value >= 1 && value <= max;
}

/** Above 0 and with two decimals at most: 0.29 × 100 is 28.999…, so it compares the rounded one. */
function isQuantity(value: number): boolean {
  return value > 0 && value <= RECIPE_LIMITS.quantity && Math.round(value * 100) / 100 === value;
}

function titleViolations(title: string): RecipeViolation[] {
  const length = lengthOf(title);
  if (length === 0) return [{ field: 'title', violation: 'missing' }];
  if (length < RECIPE_LIMITS.title.min) return [{ field: 'title', violation: 'too_short' }];
  if (length > RECIPE_LIMITS.title.max) return [{ field: 'title', violation: 'too_long' }];
  return [];
}

function quantityViolation({
  quantity,
  unit,
}: IngredientLine): 'missing' | 'out_of_range' | 'not_allowed' | null {
  if (quantity === null) return unit === null || unit === 'to_taste' ? null : 'missing';
  if (unit === 'to_taste') return 'not_allowed';
  return isQuantity(quantity) ? null : 'out_of_range';
}

function lineViolations(line: IngredientLine, index: number): RecipeViolation[] {
  const found: RecipeViolation[] = [];
  const at = { field: 'ingredients', index } as const;
  const nameLength = lengthOf(line.name);
  if (nameLength === 0) found.push({ ...at, part: 'name', violation: 'missing' });
  if (nameLength > RECIPE_LIMITS.ingredientName) {
    found.push({ ...at, part: 'name', violation: 'too_long' });
  }
  const quantity = quantityViolation(line);
  if (quantity !== null) found.push({ ...at, part: 'quantity', violation: quantity });
  if (lengthOf(line.note) > RECIPE_LIMITS.ingredientNote) {
    found.push({ ...at, part: 'note', violation: 'too_long' });
  }
  return found;
}

function ingredientsViolations(ingredients: readonly IngredientLine[]): RecipeViolation[] {
  if (ingredients.length === 0) return [{ field: 'ingredients', violation: 'missing' }];
  if (ingredients.length > RECIPE_LIMITS.ingredients) {
    return [{ field: 'ingredients', violation: 'too_many' }];
  }
  return ingredients.flatMap(lineViolations);
}

/** `steps` still has the empty ones, so each index is the place that the person sees. */
function stepsViolations(steps: readonly string[]): RecipeViolation[] {
  if (steps.filter((step) => step !== '').length > RECIPE_LIMITS.steps) {
    return [{ field: 'steps', violation: 'too_many' }];
  }
  return steps.flatMap((step, index) =>
    lengthOf(step) > RECIPE_LIMITS.step ? [{ field: 'steps', index, violation: 'too_long' }] : [],
  );
}

function numbersViolations({
  servings,
  activeMinutes,
  totalMinutes,
}: RecipeFields): RecipeViolation[] {
  const found: RecipeViolation[] = [];
  const values = { servings, activeMinutes, totalMinutes };
  for (const field of ['servings', 'activeMinutes', 'totalMinutes'] as const) {
    const value = values[field];
    if (value !== null && !isCount(value, RECIPE_LIMITS[field])) {
      found.push({ field, violation: 'out_of_range' });
    }
  }
  // Two times that are wrong on their own have nothing to compare yet.
  if (
    activeMinutes !== null &&
    totalMinutes !== null &&
    totalMinutes < activeMinutes &&
    !found.some(({ field }) => field !== 'servings')
  ) {
    found.push({ field: 'totalMinutes', violation: 'less_than_active' });
  }
  return found;
}

/** Tidies the texts of a recipe and checks it whole: the recipe to store, or everything wrong. */
export function parseRecipe(fields: RecipeFields): RecipeResult {
  const steps = fields.steps.map(tidyParagraphs);
  const recipe: RecipeFields = {
    ...fields,
    title: tidyLine(fields.title),
    photoAlt: tidyLine(fields.photoAlt),
    ingredients: fields.ingredients.map((line) => ({
      ...line,
      name: tidyLine(line.name),
      note: tidyLine(line.note),
      addedAllergens: ALLERGENS.filter((allergen) => line.addedAllergens.includes(allergen)),
    })),
    steps: steps.filter((step) => step !== ''),
  };
  const violations: RecipeViolation[] = [
    ...titleViolations(recipe.title),
    ...ingredientsViolations(recipe.ingredients),
    ...stepsViolations(steps),
    ...numbersViolations(recipe),
    ...(lengthOf(recipe.photoAlt) > RECIPE_LIMITS.photoAlt
      ? [{ field: 'photoAlt', violation: 'too_long' } as const]
      : []),
  ];
  return violations.length === 0 ? { ok: true, recipe } : { ok: false, violations };
}
