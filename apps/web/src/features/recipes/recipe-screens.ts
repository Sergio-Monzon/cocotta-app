import { useMemo } from 'react';
import { useLocation } from 'wouter';

import {
  editRecipeHref,
  FROM_RECIPE_STATE,
  NEW_RECIPE_PATH,
  RECIPES_PATH,
  reviewHref,
  reviewOrigin,
  reviewState,
} from './recipe-routes';

/**
 * How the form and the review of a recipe move in the history (D-PUBLISHFLOW, ADR-0012). The review goes
 * after the form, or takes the place where the form would be when the page of the recipe opened it, so
 * «Atrás» always shows the screen that the person had before, and never one that is done. `id` is the one
 * of the address, and a new recipe has none, also once it is saved.
 */
export function useRecipeScreens(id: string | undefined) {
  const [, navigate] = useLocation();
  return useMemo(
    () => ({
      /** From the form. `unsavedKey` finds what it has not saved, if the page is loaded again. */
      openReview(unsavedKey: string) {
        const { origin } = reviewOrigin(window.history.state);
        navigate(reviewHref(id), { state: reviewState(unsavedKey, origin) });
      },
      /** From the review: the form that opened it, or one in its place. */
      openForm() {
        const { form, origin } = reviewOrigin(window.history.state);
        if (form) {
          window.history.back();
          return;
        }
        navigate(id === undefined ? NEW_RECIPE_PATH : editRecipeHref(id), {
          replace: true,
          state: origin === 'recipe' ? FROM_RECIPE_STATE : null,
        });
      },
      /** From any of the two, once it is done, to the page of the recipe or to «Mis recetas». */
      leaveTo(path: string) {
        const { form, origin } = reviewOrigin(window.history.state);
        if (origin === (path === RECIPES_PATH ? 'recipes' : 'recipe')) {
          // It is already in the history, before the screens that are done.
          if (form) window.history.go(-2);
          else window.history.back();
          return;
        }
        const takeItsPlace = () => {
          navigate(path, { replace: true });
        };
        if (!form) {
          takeItsPlace();
          return;
        }
        window.addEventListener('popstate', takeItsPlace, { once: true });
        window.history.back();
      },
    }),
    [id, navigate],
  );
}
