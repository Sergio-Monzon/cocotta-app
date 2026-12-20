import { normalizeText } from '../text/normalize.js';

/** What leaves no letter: the accents, and what nobody sees, such as the soft hyphen of a web page. */
const UNSEEN = /[\p{M}\p{Default_Ignorable_Code_Point}]+|[^\P{Cc}\s]+/gu;

/** The second half looks behind, so that a long run of dots inside a name is read only once. */
const PUNCTUATION_AROUND = /^[\s\p{P}]+|(?<![\s\p{P}])[\s\p{P}]+$/gu;

/**
 * The key that two spellings of the same ingredient share: no accents, no capitals, single spaces,
 * no characters that nobody sees and no punctuation around it. A name written by hand that has the
 * key of a listed ingredient, or of one of its other names, is that ingredient, with its allergens
 * (TEC-1 and D-ALLERGENLOCK): two names that read the same cannot have two keys.
 *
 * The database keeps these keys. Whoever changes this function writes the migration that makes them
 * again.
 */
export function ingredientKey(name: string): string {
  // NFKD also takes apart a ligature and the full-width letters, which read as the usual ones.
  return normalizeText(name, 'NFKD')
    .replace(UNSEEN, '')
    .toLowerCase()
    .replace(PUNCTUATION_AROUND, '')
    .replace(/\s+/gu, ' ');
}
