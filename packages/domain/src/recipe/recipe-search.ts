import { ingredientKey } from '../ingredient/ingredient-key.js';

/**
 * What only joins two words. «Sin» is not here, because it changes what the next one means, and
 * neither is «te», which is also «té» without its accent.
 */
const JOINING = new Set([
  'a',
  'al',
  'con',
  'de',
  'del',
  'e',
  'el',
  'en',
  'la',
  'las',
  'los',
  'o',
  'para',
  'por',
  'u',
  'un',
  'una',
  'y',
]);

/** Each word is a search of its own in the database: a text full of them would keep it busy. */
const MAX_WORDS = 8;

/**
 * The words that a recipe has to have, in its title or in its ingredients, to be found by a text
 * (MKT-2): without accents or capitals, each one once, and without what only joins the others, so that
 * «tarta con queso» finds «Tarta de queso». Only the first eight count. Empty if the text has no
 * word at all.
 */
export function recipeSearchWords(text: string): string[] {
  const words = [
    ...new Set(
      ingredientKey(text)
        .split(/[^\p{L}\p{N}]+/u)
        .filter((word) => word !== ''),
    ),
  ];
  const telling = words.filter((word) => !JOINING.has(word));
  return (telling.length > 0 ? telling : words).slice(0, MAX_WORDS);
}
