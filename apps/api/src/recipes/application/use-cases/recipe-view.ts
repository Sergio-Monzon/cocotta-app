import { declareAllergens, giveToUnknown, type Allergen } from '@cocotta/domain';

import type { ObjectStorage } from '../ports/object-storage.js';
import type { PublicRecipe, PublicRecipeSummary } from '../ports/public-recipes.js';
import type { RecipeSummary, StoredLine, StoredRecipe } from '../ports/recipe-repository.js';
import { photoFiles } from './photo-files.js';

type AllergensView = { status: 'declared'; allergens: Allergen[] } | { status: 'not_declared' };

/** What a view adds to a recipe, worked out each time from the list of today (ADR-0015). */
interface Shown {
  readonly allergens: AllergensView;
  /** Links that expire, made again in each answer (D-PHOTOS). */
  readonly photo: { large: string; small: string } | null;
}

/** A recipe for its author. */
export type RecipeView = Omit<StoredRecipe, 'photoKey' | 'addedAllergens'> & Shown;

/** A published recipe, for anyone (ADR-0018). */
export type PublicRecipeView = Omit<PublicRecipe, 'photoKey' | 'addedAllergens' | 'avatar'> & Shown;

/** The card of a published recipe. */
export interface PublicRecipeSummaryView extends Omit<
  PublicRecipeSummary,
  'photoKey' | 'addedAllergens' | 'ingredients'
> {
  /** The link to the small copy. */
  readonly photo: string | null;
  readonly allergens: AllergensView;
  readonly unknownIngredients: number;
}

export interface RecipeSummaryView extends Omit<RecipeSummary, 'photoKey'> {
  /** The link to the small copy. */
  readonly photo: string | null;
}

/** Turns what is stored into what the web shows. */
export class RecipeViews {
  constructor(private readonly storage: ObjectStorage) {}

  recipe(recipe: StoredRecipe): Promise<RecipeView>;
  recipe(recipe: Omit<PublicRecipe, 'avatar'>): Promise<PublicRecipeView>;
  async recipe({
    photoKey,
    addedAllergens,
    ...recipe
  }: StoredRecipe | Omit<PublicRecipe, 'avatar'>): Promise<RecipeView | PublicRecipeView> {
    const ingredients = giveToUnknown(recipe.ingredients, addedAllergens);
    return {
      ...recipe,
      ingredients,
      allergens: declared(ingredients),
      photo: photoKey === null ? null : await this.photo(photoKey),
    };
  }

  async summary({ photoKey, ...recipe }: RecipeSummary): Promise<RecipeSummaryView> {
    return {
      ...recipe,
      photo: await this.smallPhoto(photoKey),
    };
  }

  async publicSummary({
    photoKey,
    addedAllergens,
    ingredients,
    ...recipe
  }: PublicRecipeSummary): Promise<PublicRecipeSummaryView> {
    return {
      ...recipe,
      photo: await this.smallPhoto(photoKey),
      allergens: declared(giveToUnknown(ingredients, addedAllergens)),
      unknownIngredients: ingredients.filter(({ linked }) => !linked).length,
    };
  }

  /** The link to the small copy, for a list. */
  smallPhoto(photoKey: string): Promise<string>;
  smallPhoto(photoKey: string | null): Promise<string | null>;
  async smallPhoto(photoKey: string | null): Promise<string | null> {
    return photoKey === null ? null : this.storage.signedUrl(photoFiles(photoKey).small);
  }

  private async photo(photoKey: string): Promise<{ large: string; small: string }> {
    const { large, small } = photoFiles(photoKey);
    return {
      large: await this.storage.signedUrl(large),
      small: await this.storage.signedUrl(small),
    };
  }
}

/** What the ingredients declare together, those of the list and those that the author added. */
function declared(
  ingredients: readonly Pick<StoredLine, 'contains' | 'addedAllergens'>[],
): AllergensView {
  const declaration = declareAllergens({
    fromIngredients: ingredients.map(({ contains }) => contains),
    added: ingredients.flatMap((line) => line.addedAllergens),
  });
  return declaration.status === 'declared'
    ? { status: 'declared', allergens: [...declaration.allergens] }
    : { status: 'not_declared' };
}
