import { parseAliasFormat } from '@cocotta/domain';

import { avatarViewOf, type AvatarView } from '../../../shared/avatars/avatar.js';
import { CodedError } from '../../../shared/errors/coded-error.js';
import { CODES } from '../../../shared/errors/codes.js';
import type { PublicRecipes } from '../ports/public-recipes.js';
import type { RecipeViews } from './recipe-view.js';

/**
 * The public profile of an alias (COM-1). It only looks at what is published, so an alias that never
 * was, a retired one, that of a deleted account and that of who published nothing answer the same. A
 * public collection counts, also with only recipes of other people: its page leads here (c11).
 */
export class GetPublicProfile {
  constructor(
    private readonly recipes: PublicRecipes,
    private readonly views: RecipeViews,
  ) {}

  async execute(
    written: string,
  ): Promise<{ alias: string; avatar: AvatarView; recipeCount: number }> {
    const parsed = parseAliasFormat(written);
    if (!parsed.ok) throw new CodedError(CODES.PROFILE_NOT_FOUND);
    const profile = await this.recipes.profile(parsed.alias);
    if (profile === undefined) throw new CodedError(CODES.PROFILE_NOT_FOUND);
    const avatar = await avatarViewOf(profile.avatar, (key) => this.views.smallPhoto(key));
    return { alias: parsed.alias, avatar, recipeCount: profile.recipeCount };
  }
}
