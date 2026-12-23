/** What publishing asks of a recipe, on top of what saving it does (UXP-2, ADR-0018 § 2). */
import { ALLERGENS } from '../allergens/allergens.js';
import { ingredientKey } from '../ingredient/ingredient-key.js';
import type { IngredientLine, RecipeFields } from './recipe.js';

export type PublicationGap = 'steps' | 'difficulty';

/**
 * What a saved recipe still lacks to be public, in the order of the form. Its title and an ingredient
 * are never missing: without them it could not be saved.
 */
export function publicationGaps({
  steps,
  difficulty,
}: Pick<RecipeFields, 'steps' | 'difficulty'>): PublicationGap[] {
  const gaps: PublicationGap[] = [];
  if (steps.length === 0) gaps.push('steps');
  if (difficulty === null) gaps.push('difficulty');
  return gaps;
}

/** What the author reviews of an ingredient. */
export type ReviewedLine = Pick<IngredientLine, 'name' | 'note' | 'addedAllergens'>;

/** The same text for two lines that mean the same to someone with an allergy. */
function signature({ name, note, addedAllergens }: ReviewedLine): string {
  return JSON.stringify([
    ingredientKey(name),
    note,
    ALLERGENS.filter((allergen) => addedAllergens.includes(allergen)),
  ]);
}

/**
 * Whether the ingredients or the added allergens of a public recipe change, so that its author has to
 * review them again (D-ALLERGENCHECK). Neither the order nor the quantities count. A note does: «con
 * nueces» is an ingredient too.
 */
export function needsAllergenReview(
  saved: readonly ReviewedLine[],
  next: readonly ReviewedLine[],
): boolean {
  const [before, after] = [new Set(saved.map(signature)), new Set(next.map(signature))];
  return before.size !== after.size || [...before].some((line) => !after.has(line));
}
