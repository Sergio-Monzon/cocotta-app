// The addresses of «Tu imagen» (a2 and a4 of M4) and what they hand over to «Perfil». Nothing about a
// person travels in the address (ADR-0012).
import { FROM_CARD_STATE, openedFromCard } from '../recipes/recipe-routes';

/** «Tu imagen», where the person chooses one. */
export const AVATAR_PATH = '/settings/image';

/** «Tu foto», the one that they have just chosen, before it is sent. */
export const AVATAR_PHOTO_PATH = '/settings/image/photo';

/** The two screens, which are one route, so that going from one to the other loses nothing. */
export const AVATAR_PATHS = /^\/settings\/image(?:\/(?<step>photo))?\/?$/iu;

const FROM_IMAGE = Object.freeze({ ...FROM_CARD_STATE });
const FROM_IMAGE_OF_SETTINGS = Object.freeze({ ...FROM_CARD_STATE, settings: true });

/** The state of the entry of «Tu foto»: «Tu imagen» is one back, and «Perfil», maybe, one more. */
export function photoEntryState(imageState: unknown): object {
  return openedFromCard(imageState) ? FROM_IMAGE_OF_SETTINGS : FROM_IMAGE;
}

/** Whether «Perfil» is two back from «Tu foto». */
export function isSettingsTwoBack(state: unknown): boolean {
  return openedFromCard(state) && 'settings' in (state as object);
}

// In memory, for this page only, as the alias that c11 saves. It is peeked when «Perfil» mounts and
// cleared by an effect, so that React rendering it twice in development reads it twice.
let saved = false;

/** Called once the image is saved, so that «Perfil» says «Hecho:». */
export function handOverSavedAvatar(): void {
  saved = true;
}

export function peekSavedAvatar(): boolean {
  return saved;
}

export function clearSavedAvatar(): void {
  saved = false;
}
