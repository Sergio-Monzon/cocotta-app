import blue from './drawings/cloth-blue.svg?no-inline';
import pink from './drawings/cloth-pink.svg?no-inline';
import sage from './drawings/cloth-sage.svg?no-inline';
import band from './drawings/plate-band.svg?no-inline';
import octagon from './drawings/plate-octagon.svg?no-inline';
import oval from './drawings/plate-oval.svg?no-inline';
import rings from './drawings/plate-rings.svg?no-inline';
import square from './drawings/plate-square.svg?no-inline';
import wavy from './drawings/plate-wavy.svg?no-inline';

// The drawings are files of their own, never written into the code as `data:`, which the policy of the
// page refuses (`img-src`, `content-security-policy.ts`).

interface Plate {
  readonly src: string;
  /** Wider than tall, so that a small square leaves it less room at its sides. */
  readonly wide?: true;
}

/** The order of both lists decides which one each recipe gets: a change here changes them all. */
const PLATES: readonly Plate[] = [
  { src: band },
  { src: rings },
  { src: wavy },
  { src: octagon },
  { src: square },
  { src: oval, wide: true },
];
const CLOTHS: readonly string[] = [sage, blue, pink];

/** FNV-1a, 32 bits: short, and it spreads well ids that are almost the same. */
function hashOf(text: string): number {
  let hash = 0x811c9dc5;
  for (const character of text) {
    hash = Math.imul(hash ^ (character.codePointAt(0) as number), 0x01000193);
  }
  return hash >>> 0;
}

/**
 * The empty plate of a recipe without a photo, and its cloth (D-NOPHOTO). It looks like chance, and it is
 * the same one on every screen and for everyone, because it comes from the id: nothing is stored, and the
 * recipes from before have theirs. Never from the title or the ingredients, or it would seem to say
 * something of the dish.
 */
export function drawingsOf(recipeId: string): { cloth: string; plate: Plate } {
  const n = hashOf(recipeId) % (PLATES.length * CLOTHS.length);
  return {
    cloth: CLOTHS[Math.floor(n / PLATES.length)] as string,
    plate: PLATES[n % PLATES.length] as Plate,
  };
}
