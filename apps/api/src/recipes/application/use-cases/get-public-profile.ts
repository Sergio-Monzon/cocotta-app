import { parseAliasFormat } from '@cocotta/domain';

import { CodedError } from '../../../shared/errors/coded-error.js';
import { CODES } from '../../../shared/errors/codes.js';
import type { PublicRecipes } from '../ports/public-recipes.js';

/**
 * The public profile of an alias (COM-1). It only looks at what is published, so an alias that never
 * was, a retired one, that of a deleted account and that of who published nothing answer the same.
 */
export class GetPublicProfile {
  constructor(private readonly recipes: PublicRecipes) {}

  async execute(written: string): Promise<{ alias: string; recipeCount: number }> {
    const parsed = parseAliasFormat(written);
    const recipeCount = parsed.ok ? await this.recipes.count({ alias: parsed.alias }) : 0;
    if (!parsed.ok || recipeCount === 0) throw new CodedError(CODES.PROFILE_NOT_FOUND);
    return { alias: parsed.alias, recipeCount };
  }
}
