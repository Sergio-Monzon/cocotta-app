import { useRoute } from 'wouter';

import { useSession } from '../../shared/session/session-provider';
import { mayBeSignedIn } from '../../shared/session/signed-in-mark';
import { COLLECTION_PATH, collectionHref, COOKBOOK_PATH } from '../collections/collection-routes';
import { RECIPE_PATH, recipeHref, RECIPES_PATH } from '../recipes/recipe-routes';
import { SETTINGS_PATH } from '../sign-in/return-path';
import { SessionSlotView } from './session-slot-view';

/**
 * Reads the session, and leaves everything on screen to the view (ADR-0004). From a recipe or a
 * collection, signing in comes back to it, because it may be the person's own private one. The screens of the two tabs that need a session
 * offer it themselves (s1 of M4), so the header does not say it twice. Where nobody has signed in, it
 * does not wait to offer it: there, the SDK arrives last (ADR-0011).
 */
export function SessionSlotContainer() {
  const { status } = useSession();
  const [, recipe] = useRoute(RECIPE_PATH);
  const [, collection] = useRoute(COLLECTION_PATH);
  const [atCookbook] = useRoute(COOKBOOK_PATH);
  const [atRecipes] = useRoute(RECIPES_PATH);
  const [atSettings] = useRoute(SETTINGS_PATH);
  if (atCookbook || atRecipes || atSettings) return null;
  return (
    <SessionSlotView
      status={status === 'unknown' && !mayBeSignedIn() ? 'signed-out' : status}
      returnTo={
        recipe === null
          ? collection === null
            ? undefined
            : collectionHref(collection.id)
          : recipeHref(recipe.id)
      }
    />
  );
}
