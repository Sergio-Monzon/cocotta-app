import { useLocation } from 'wouter';

import { IconButton } from '../../shared/ui/atoms/icon-button/icon-button';
import { recipeHref, reviewOrigin } from './recipe-routes';

/**
 * «Volver» of the review of a recipe, in the header (D-PUBLISHFLOW): to the screen that opened it, the
 * form or the page of the recipe, so that nothing of what is written is lost. A button and not a link,
 * because it goes back in the history, as «Atrás» does. Opened from anywhere else, the page of the
 * recipe takes its place. `id` is the one of the address, `new` for a new one.
 */
export function ReviewBack({ id }: { id: string }) {
  const [, navigate] = useLocation();
  return (
    <IconButton
      name="atras"
      labelId="comun.volver"
      onClick={() => {
        const { form, origin } = reviewOrigin(window.history.state);
        if (form || origin !== undefined) {
          window.history.back();
          return;
        }
        // For a new one too: `/recipes/new` is its form.
        navigate(recipeHref(id), { replace: true });
      }}
    />
  );
}
