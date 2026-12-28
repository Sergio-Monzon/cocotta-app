import { avatarViewOf, type AvatarView } from '../../../shared/avatars/avatar.js';
import { CodedError } from '../../../shared/errors/coded-error.js';
import { CODES } from '../../../shared/errors/codes.js';
import type { PublicRecipes } from '../ports/public-recipes.js';
import type { PublicRecipeView, RecipeViews } from './recipe-view.js';

/** A recipe that its author published, for anyone (ADR-0018). A private one does not exist here. */
export class GetPublicRecipe {
  constructor(
    private readonly recipes: PublicRecipes,
    private readonly views: RecipeViews,
  ) {}

  async execute(id: string): Promise<PublicRecipeView & { avatar: AvatarView | null }> {
    const found = await this.recipes.find(id);
    if (found === undefined) throw new CodedError(CODES.RECIPE_NOT_FOUND);
    const { avatar, ...recipe } = found;
    return {
      ...(await this.views.recipe(recipe)),
      avatar:
        avatar === null ? null : await avatarViewOf(avatar, (key) => this.views.smallPhoto(key)),
    };
  }
}
