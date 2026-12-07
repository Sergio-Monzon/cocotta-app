// What c10 and c11 share (G2 § 15): the address of c11, the sign before an alias, and the state of
// the history with which c10 opens after c11 saved the alias, so that c10 says «Hecho:». The state
// travels in the history and never in the address, which carries nothing about a person (ADR-0012).

/** The address of c11, «Cambiar el alias», which «Cambiar el alias» of c10 opens (ADR-0012). */
export const CHANGE_ALIAS_PATH = '/settings/alias';

/** The sign that goes before an alias wherever it is shown (G2 § 15, c10). Not text of the catalog. */
export const ALIAS_SIGIL = '@';

const ALIAS_CHANGED = 'alias-changed';

/** The state of the history with which c10 opens once c11 saved `alias`, as the API stored it. */
export function aliasChangedState(alias: string): { cocotta: string; alias: string } {
  return { cocotta: ALIAS_CHANGED, alias };
}

/** The alias that c11 saved, from the state of the history of c10, or nothing. */
export function aliasChangedFrom(state: unknown): string | undefined {
  if (typeof state !== 'object' || state === null) return undefined;
  if (!('cocotta' in state) || state.cocotta !== ALIAS_CHANGED || !('alias' in state)) {
    return undefined;
  }
  return typeof state.alias === 'string' && state.alias !== '' ? state.alias : undefined;
}
