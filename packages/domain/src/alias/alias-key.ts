/**
 * The key of an alias: the UTS #39 skeleton of its stored form, plus our own confusables
 * (COM-1, PO-21.2 and ADR-0013 § 3). Two aliases are the same alias exactly when their keys are
 * equal, so the key decides uniqueness and the reserved aliases. It is only ever compared, never
 * shown: UTS #39 warns that a skeleton is not meant for display.
 */
import { PROTOTYPES } from './confusables.generated.js';

/** Step 2 of the skeleton. JavaScript has the property built in, so no file of Unicode is needed. */
const DEFAULT_IGNORABLE = /\p{Default_Ignorable_Code_Point}/gu;

/**
 * Our own confusables, applied to the skeleton character by character, for an equivalence that
 * COM-1 needs and the table lacks (ADR-0013 § 3).
 *
 * Only one: UTS #39 18.0.0 gives «0» the prototype «O», in uppercase, and leaves «o» as it is.
 * Stored aliases are lowercase, so without it «c0cotta» and «cocotta» would not collide. «O» only
 * reaches a skeleton from «0», because a stored alias has no uppercase letter.
 */
export const OWN_CONFUSABLES: ReadonlyMap<string, string> = new Map([['O', 'o']]);

/**
 * The skeleton of UTS #39 18.0.0: NFD, drop the default ignorable characters, put each character's
 * prototype in its place, and NFD again.
 *
 * It only knows the prototypes that the domain keeps, those of the characters of a stored alias and
 * of the reserved aliases (ADR-0013 § 4). Any other character throws, instead of silently becoming
 * its own prototype when the table may say otherwise.
 */
export function skeleton(text: string): string {
  const characters = Array.from(text.normalize('NFD').replace(DEFAULT_IGNORABLE, ''));
  const prototypes = characters.map((character) => {
    const prototype = PROTOTYPES.get(character);
    if (prototype === undefined) {
      throw new RangeError('A character has no prototype in the domain (ADR-0013 § 4).');
    }
    return prototype;
  });
  return prototypes.join('').normalize('NFD');
}

/** The key of a stored alias, as kept in `alias_keys` (ADR-0013 § 6). */
export function aliasKey(storedAlias: string): string {
  return Array.from(
    skeleton(storedAlias),
    (character) => OWN_CONFUSABLES.get(character) ?? character,
  ).join('');
}
