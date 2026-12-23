import { useHistoryState } from 'wouter/use-browser-location';

import { IconButton } from '../../shared/ui/atoms/icon-button/icon-button';
import { IconLink } from '../../shared/ui/atoms/icon-link/icon-link';
import { openedFromCard } from './recipe-routes';

/**
 * «Volver» of what a card or an alias opens, in the header: one back in the history, as «Atrás», so that
 * the person finds the list where it was. Opened from anywhere else, such as a link that someone sent,
 * it is a link to `fallback`.
 */
export function CardBack({ fallback }: { fallback: string }) {
  if (!openedFromCard(useHistoryState<unknown>())) {
    return <IconLink href={fallback} name="atras" labelId="comun.volver" />;
  }
  return (
    <IconButton
      name="atras"
      labelId="comun.volver"
      onClick={() => {
        window.history.back();
      }}
    />
  );
}
