/**
 * The allergens of a recipe (LEG-3 and D-ALLERGENLOCK).
 *
 * - The ones of its listed ingredients declare themselves, and nobody can take them out: whoever
 *   uses another product changes the ingredient. The author adds the rest.
 * - Nothing declared is not the same as nothing in it, so the two states have their own names and
 *   there is no boolean that could be read as «it has none».
 */

/** The 14 of Annex II of Regulation (EU) 1169/2011, in its order. */
export const ALLERGENS = [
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

export type Allergen = (typeof ALLERGENS)[number];

export type AllergenDeclaration =
  | { readonly status: 'declared'; readonly allergens: readonly Allergen[] }
  | { readonly status: 'not_declared' };

export interface AllergenSources {
  /** What each listed ingredient of the recipe always contains. */
  readonly fromIngredients: readonly (readonly Allergen[])[];
  /** What the author adds, as for an ingredient that is not in the list. */
  readonly added: readonly Allergen[];
}

/** What a recipe declares: everything that its ingredients bring and everything that is added. */
export function declareAllergens({ fromIngredients, added }: AllergenSources): AllergenDeclaration {
  const all = new Set([...fromIngredients.flat(), ...added]);
  if (all.size === 0) return { status: 'not_declared' };
  return { status: 'declared', allergens: ALLERGENS.filter((allergen) => all.has(allergen)) };
}

export interface IngredientAllergens {
  readonly name: string;
  readonly contains: readonly Allergen[];
}

export interface AllergenReason {
  readonly allergen: Allergen;
  /** The names of the ingredients that bring it, in the order of the recipe. */
  readonly ingredients: readonly string[];
}

/** Why each allergen that nobody can take out is there (rc9 of G2 § 16). */
export function allergenReasons(ingredients: readonly IngredientAllergens[]): AllergenReason[] {
  return ALLERGENS.map((allergen) => ({
    allergen,
    ingredients: [
      ...new Set(
        ingredients.filter(({ contains }) => contains.includes(allergen)).map(({ name }) => name),
      ),
    ],
  })).filter(({ ingredients: names }) => names.length > 0);
}

/**
 * Until v0.4.1, an author added allergens to the whole recipe. They are of an ingredient that the list
 * does not know, and nobody can tell which one, so each of those gets them all: one that is missing does
 * more harm than one too many, which its author can take out (ADR-0018 § 3).
 */
export function giveToUnknown<
  Line extends { readonly linked: boolean; readonly addedAllergens: readonly Allergen[] },
>(ingredients: readonly Line[], added: readonly Allergen[]) {
  return ingredients.map((line) => ({
    ...line,
    addedAllergens: ALLERGENS.filter(
      (one) => line.addedAllergens.includes(one) || (!line.linked && added.includes(one)),
    ),
  }));
}
