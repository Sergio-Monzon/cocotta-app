import { declareAllergens, giveToUnknown, type Allergen } from '@cocotta/domain';

import type { ObjectStorage } from '../ports/object-storage.js';
import type { RecipeSummary, StoredRecipe } from '../ports/recipe-repository.js';
import { photoFiles } from './photo-files.js';

/** A recipe with what it declares, worked out each time from the list of today (ADR-0015). */
export interface RecipeView extends Omit<StoredRecipe, 'photoKey' | 'addedAllergens'> {
  readonly allergens: { status: 'declared'; allergens: Allergen[] } | { status: 'not_declared' };
  /** Links that expire, made again in each answer (D-PHOTOS). */
  readonly photo: { large: string; small: string } | null;
}

export interface RecipeSummaryView extends Omit<RecipeSummary, 'photoKey'> {
  /** The link to the small copy. */
  readonly photo: string | null;
}

/** Turns what is stored into what the web shows. */
export class RecipeViews {
  constructor(private readonly storage: ObjectStorage) {}

  async recipe({ photoKey, addedAllergens, ...recipe }: StoredRecipe): Promise<RecipeView> {
    const ingredients = giveToUnknown(recipe.ingredients, addedAllergens);
    const declaration = declareAllergens({
      fromIngredients: ingredients.map(({ contains }) => contains),
      added: ingredients.flatMap((line) => line.addedAllergens),
    });
    return {
      ...recipe,
      ingredients,
      allergens:
        declaration.status === 'declared'
          ? { status: 'declared', allergens: [...declaration.allergens] }
          : { status: 'not_declared' },
      photo: photoKey === null ? null : await this.photo(photoKey),
    };
  }

  async summary({ photoKey, ...recipe }: RecipeSummary): Promise<RecipeSummaryView> {
    return {
      ...recipe,
      photo: photoKey === null ? null : await this.storage.signedUrl(photoFiles(photoKey).small),
    };
  }

  private async photo(photoKey: string): Promise<{ large: string; small: string }> {
    const { large, small } = photoFiles(photoKey);
    return {
      large: await this.storage.signedUrl(large),
      small: await this.storage.signedUrl(small),
    };
  }
}
