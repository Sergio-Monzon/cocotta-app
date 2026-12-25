// Where the person was on a list of public recipes when they opened one of them, so that «Volver» and
// «Atrás» bring them back to it. It goes in the entry of the list in the history, so that it is only of
// that list. It holds no recipe: they are asked for again, because their photos expire (ADR-0016) and
// one of them may no longer be public.

export interface ListPlace {
  /** The id of what the person opened: a recipe, or a collection of the same page. */
  readonly opened: string;
  /** How many recipes the list had. */
  readonly shown: number;
}

const PLACE = 'listPlace';

/** What the entry of the history carries besides the place, such as `FROM_CARD_STATE`. */
function entry(): Record<string, unknown> {
  const state: unknown = window.history.state;
  return typeof state === 'object' && state !== null ? { ...state } : {};
}

/** Notes the place in the entry of the page that is open, just before it opens the recipe. */
export function keepListPlace(place: ListPlace): void {
  window.history.replaceState({ ...entry(), [PLACE]: place }, '');
}

/** The place that the entry of the page that is open carries, if any. */
export function listPlace(): ListPlace | undefined {
  const place = entry()[PLACE];
  if (typeof place !== 'object' || place === null) return undefined;
  if (!('opened' in place) || !('shown' in place)) return undefined;
  const { opened, shown } = place;
  return typeof opened === 'string' && typeof shown === 'number' ? { opened, shown } : undefined;
}

/** Forgets it once the person is there, so that loading the page again starts the list again. */
export function forgetListPlace(): void {
  const { [PLACE]: place, ...rest } = entry();
  if (place !== undefined) window.history.replaceState(rest, '');
}
