import { ingredientKey } from '../ingredient/ingredient-key.js';

/**
 * What only joins two words. «Te» is not here, because it is also «té» without its accent.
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

/** What the next word means depends on it, so the two go together. */
const WITHOUT = 'sin';

/**
 * The words that a recipe has to have, in its title or in one of its ingredients, to be found by a text
 * (MKT-2): without accents or capitals, each one once, and without what only joins the others, so that
 * «tarta con queso» finds «Tarta de queso». «Sin» comes with what it leaves out, as «sin azucar», which
 * has to be found together and in that order. Only the first eight count. Empty if the text has no word
 * at all.
 */
export function recipeSearchWords(text: string): string[] {
  const written = ingredientKey(text)
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word !== '');
  const telling: string[] = [];
  let leftOut: string[] = [];
  for (const word of written) {
    if (word === WITHOUT) {
      leftOut = [WITHOUT];
    } else if (JOINING.has(word)) {
      if (leftOut.length > 0) leftOut.push(word);
    } else {
      telling.push([...leftOut, word].join(' '));
      leftOut = [];
    }
  }
  if (leftOut.length > 0) telling.push(WITHOUT);
  return [...new Set(telling.length > 0 ? telling : written)].slice(0, MAX_WORDS);
}
