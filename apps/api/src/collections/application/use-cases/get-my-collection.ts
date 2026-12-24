import type {
  PublicRecipeSummaryView,
  RecipeViews,
} from '../../../recipes/application/use-cases/recipe-view.js';
import type { SignedInAccount } from '../../../shared/auth/signed-in-account.js';
import { CodedError } from '../../../shared/errors/coded-error.js';
import { CODES } from '../../../shared/errors/codes.js';
import type { CollectionRepository, StoredCollection } from '../ports/collection-repository.js';

/** A collection for its owner. */
export interface CollectionView extends Omit<StoredCollection, 'recipes'> {
  readonly recipeCount: number;
  readonly recipes: {
    readonly id: string;
    readonly recipe:
      | (Omit<PublicRecipeSummaryView, 'id'> & {
          readonly own: boolean;
          readonly published: boolean;
        })
      | null;
  }[];
}

/** A collection of the account, with the recipes that it can still see and a hole for each other one. */
export class GetMyCollection {
  constructor(
    private readonly collections: CollectionRepository,
    private readonly views: RecipeViews,
  ) {}

  async execute(account: SignedInAccount, id: string): Promise<CollectionView> {
    const collection = await this.collections.find(account.id, id);
    if (collection === undefined) throw new CodedError(CODES.COLLECTION_NOT_FOUND);
    return {
      ...collection,
      recipeCount: collection.recipes.length,
      recipes: await Promise.all(
        collection.recipes.map(async ({ id: recipeId, recipe }) => {
          if (recipe === null) return { id: recipeId, recipe };
          const { own, published, ...card } = recipe;
          const { id: shown, ...view } = await this.views.publicSummary({ id: recipeId, ...card });
          return { id: shown, recipe: { ...view, own, published } };
        }),
      ),
    };
  }
}
