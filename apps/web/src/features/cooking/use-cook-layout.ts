import { useSyncExternalStore } from 'react';

/** The phone lying down of `cook.module.css`. In pixels: the text of the browser does not change them. */
const LYING = '(orientation: landscape) and (max-height: 480px) and (min-width: 560px)';
/** Where «Marcar» and «Volver a la receta» fit side by side with the largest text. */
const WIDE = '(min-width: 736px)';

const read = () => {
  if (!window.matchMedia(LYING).matches) return 'upright';
  const large = document.documentElement.dataset.textScale === 'compact';
  return large && !window.matchMedia(WIDE).matches ? 'lying-narrow' : 'lying';
};

function subscribe(changed: () => void) {
  const queries = [LYING, WIDE].map((query) => window.matchMedia(query));
  const letters = new MutationObserver(changed);
  for (const query of queries) query.addEventListener('change', changed);
  letters.observe(document.documentElement, { attributeFilter: ['data-text-scale'] });
  return () => {
    for (const query of queries) query.removeEventListener('change', changed);
    letters.disconnect();
  };
}

/**
 * How the end of a recipe is laid out, for what changes its order: «Volver a la receta» is beside «Atrás», in
 * the place of «Terminar», unless it fits beside «Marcar» with the phone `lying` down, where the notices go
 * under the buttons. Code and not styles, so that the keyboard and a screen reader go as it is seen.
 */
export function useCookLayout() {
  return useSyncExternalStore(subscribe, read);
}
