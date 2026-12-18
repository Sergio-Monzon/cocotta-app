/**
 * The key that two spellings of the same ingredient share: no accents, no capitals and single
 * spaces. A name written by hand that has the key of a listed ingredient, or of one of its other
 * names, is that ingredient, with its allergens (TEC-1 and D-ALLERGENLOCK).
 */
export function ingredientKey(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}+/gu, '')
    .replace(/\s+/gu, ' ')
    .trim();
}
