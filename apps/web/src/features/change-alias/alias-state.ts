// What c10 and c11 share (G2 § 15): the address of c11, the sign before an alias, and what c10 and
// c11 hand each other in memory: that c11 was opened from Ajustes (so that going back returns to the
// entry of Ajustes in the history) and the alias just saved (so that c10 says «Hecho:»). Nothing about
// a person travels in the address (ADR-0012).

/** The address of c11, «Cambiar el alias», which «Cambiar el alias» of c10 opens (ADR-0012). */
export const CHANGE_ALIAS_PATH = '/settings/alias';

/** The sign that goes before an alias wherever it is shown (G2 § 15, c10). Not text of the catalog. */
export const ALIAS_SIGIL = '@';

// What c10 and c11 hand each other in memory, for this page only (never in the address, the history,
// localStorage or sessionStorage). Each value is peeked when its screen mounts and cleared by an
// effect of that screen, so that React rendering a screen twice in development reads it twice.

let openedFromSettings = false;
let savedAlias: string | undefined;

/** c10 calls it when «Cambiar el alias» is followed: c11 then opens from Ajustes in this page. */
export function markChangeAliasOpenedFromSettings(): void {
  openedFromSettings = true;
}

/** Whether c11 was opened from Ajustes, without clearing the mark. */
export function wasChangeAliasOpenedFromSettings(): boolean {
  return openedFromSettings;
}

/** c11 calls it when it mounts, whether or not it used the mark: no mark survives to another visit. */
export function clearChangeAliasOpenedFromSettings(): void {
  openedFromSettings = false;
}

/** c11 calls it once `alias` is saved, as the API stored it, so that c10 says «Hecho:». */
export function handOverSavedAlias(alias: string): void {
  savedAlias = alias;
}

/** The alias that c11 just saved, without clearing it, or nothing. */
export function peekSavedAlias(): string | undefined {
  return savedAlias;
}

/** c10 calls it once it has read the alias, and c11 when it mounts: a stale one never shows. */
export function clearSavedAlias(): void {
  savedAlias = undefined;
}
