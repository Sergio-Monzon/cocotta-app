import { useRoute } from 'wouter';

import { useSession } from '../../shared/session/session-provider';
import { RECIPE_PATH, recipeHref } from '../recipes/recipe-routes';
import { SessionSlotView } from './session-slot-view';

/**
 * Reads the session, and leaves everything on screen to the view (ADR-0004). From a recipe, signing in
 * comes back to it, because it may be the person's own private one.
 */
export function SessionSlotContainer() {
  const { status } = useSession();
  const [, recipe] = useRoute(RECIPE_PATH);
  return (
    <SessionSlotView
      status={status}
      returnTo={recipe === null ? undefined : recipeHref(recipe.id)}
    />
  );
}
