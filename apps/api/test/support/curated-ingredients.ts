import { readFile } from 'node:fs/promises';

import { ALLERGENS, ingredientKey, type Allergen } from '@cocotta/domain';

const LIST = new URL('../../../../docs/ingredientes.md', import.meta.url);

/** The allergens as `docs/ingredientes.md` writes them, in the order of Annex II. */
const NAMES = [
  'gluten',
  'crustáceos',
  'huevo',
  'pescado',
  'cacahuetes',
  'soja',
  'leche',
  'frutos de cáscara',
  'apio',
  'mostaza',
  'sésamo',
  'sulfitos',
  'altramuces',
  'moluscos',
];

export interface CuratedIngredient {
  id: string;
  name: string;
  otherNames: string[];
  contains: Allergen[];
  mayContain: Allergen[];
}

function listOf(cell: string): string[] {
  return cell === '—' ? [] : cell.split(', ');
}

function allergensOf(cell: string): Allergen[] {
  return listOf(cell).map((name) => {
    const allergen = ALLERGENS[NAMES.indexOf(name)];
    if (allergen === undefined) throw new Error(`Unknown allergen in the list: ${name}`);
    return allergen;
  });
}

/**
 * The curated list as the PO reviews it, read from its document: the tests search in the names that
 * people will find, and not in a handful that make a ranking look good.
 */
export async function curatedIngredients(): Promise<CuratedIngredient[]> {
  const document = await readFile(LIST, 'utf8');
  return document
    .slice(document.indexOf('## La lista\n'))
    .split('\n')
    .filter((line) => line.startsWith('| ') && !/^\| (?:Ingrediente\s|-)/u.test(line))
    .map((line) => {
      const [name = '', others = '', contains = '', mayContain = ''] = line
        .slice(1, -1)
        .split('|')
        .map((cell) => cell.trim());
      return {
        id: ingredientKey(name).replaceAll(' ', '-'),
        name,
        otherNames: listOf(others),
        contains: allergensOf(contains),
        mayContain: allergensOf(mayContain),
      };
    });
}
