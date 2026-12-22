// What a person is writing in the form of a recipe (G2 § 16, rc7 to rc11), before it is a recipe: the
// numbers are still the text of their fields, and each ingredient and each step has a key of its own,
// so that it is still itself after it moves. The rules are those of the domain, the same ones that the
// API applies (ADR-0015); here, each one finds its text in the catalog.
import type { IngredientSearchResponse, RecipeRequest, RecipeResponse } from '@cocotta/contracts';
import { ingredientKey, parseRecipe, type RecipeViolation } from '@cocotta/domain';

import type { MessageId } from '../../shared/i18n/message-ids';

export type Allergen = RecipeRequest['addedAllergens'][number];
export type Unit = NonNullable<RecipeRequest['ingredients'][number]['unit']>;
export type Difficulty = NonNullable<RecipeRequest['difficulty']>;
export type FoundIngredient = IngredientSearchResponse['ingredients'][number];

/** An ingredient of the form, with what the list knows about it. */
export interface DraftIngredient {
  readonly key: string;
  readonly name: string;
  readonly quantity: number | null;
  readonly unit: Unit | null;
  readonly note: string;
  /** Whether the list knows it. If not, nobody knows which allergens it has. */
  readonly linked: boolean;
  readonly contains: readonly Allergen[];
  readonly mayContain: readonly Allergen[];
}

export interface DraftStep {
  readonly key: string;
  readonly text: string;
}

export interface RecipeDraft {
  readonly title: string;
  readonly photoAlt: string;
  readonly ingredients: readonly DraftIngredient[];
  readonly steps: readonly DraftStep[];
  /** As they are written. */
  readonly activeMinutes: string;
  readonly totalMinutes: string;
  readonly servings: string;
  /** `undefined` until the person chooses, and `null` once they choose to leave it out. */
  readonly difficulty: Difficulty | null | undefined;
  readonly addedAllergens: readonly Allergen[];
}

/** The errors of the form, each under its field. */
export interface DraftErrors {
  readonly title?: MessageId;
  readonly ingredients?: MessageId;
  readonly activeMinutes?: MessageId;
  readonly totalMinutes?: MessageId;
  readonly servings?: MessageId;
}

export type DraftField = keyof DraftErrors;

/** The fields that can be wrong, in the order of the screen. */
export const DRAFT_FIELDS: readonly DraftField[] = [
  'title',
  'ingredients',
  'activeMinutes',
  'totalMinutes',
  'servings',
];

let keys = 0;

/** A key that nothing else of this page has. */
export function newKey(): string {
  keys += 1;
  return String(keys);
}

/** A new recipe, with a first step to write in. */
export function emptyDraft(): RecipeDraft {
  return {
    title: '',
    photoAlt: '',
    ingredients: [],
    steps: [{ key: newKey(), text: '' }],
    activeMinutes: '',
    totalMinutes: '',
    servings: '',
    difficulty: undefined,
    addedAllergens: [],
  };
}

const textOf = (value: number | null) => (value === null ? '' : String(value));

/** A saved recipe, to change it. */
export function draftOf(recipe: RecipeResponse): RecipeDraft {
  const { title, photoAlt, ingredients, activeMinutes, totalMinutes, servings } = recipe;
  return {
    title,
    photoAlt,
    ingredients: ingredients.map((line) => ({ ...line, key: newKey() })),
    steps: (recipe.steps.length === 0 ? [''] : recipe.steps).map((text) => ({
      key: newKey(),
      text,
    })),
    activeMinutes: textOf(activeMinutes),
    totalMinutes: textOf(totalMinutes),
    servings: textOf(servings),
    difficulty: recipe.difficulty ?? undefined,
    addedAllergens: recipe.addedAllergens,
  };
}

/** A whole number as it is written, also as «10 080»; `null` if empty and `NaN` if it is no number. */
function countOf(text: string): number | null {
  const digits = text.replace(/\s/gu, '');
  if (digits === '') return null;
  return /^\d+$/u.test(digits) ? Number(digits) : Number.NaN;
}

/** «1.500» or «1.234,5»: in Spanish, a point before three digits is of thousands, and not a decimal one. */
const WITH_THOUSANDS = /^[1-9]\d{0,2}(?:\.\d{3})+(?:,\d+)?$/u;

/** A quantity as it is written, with a comma or a point; `null` if empty, `NaN` if it is no number. */
export function quantityOf(text: string): number | null {
  const written = text.trim();
  if (written === '') return null;
  if (WITH_THOUSANDS.test(written)) {
    return Number(written.replaceAll('.', '').replace(',', '.'));
  }
  return /^\d+(?:[.,]\d+)?$/u.test(written) ? Number(written.replace(',', '.')) : Number.NaN;
}

/** The text of each violation that the form can show. Its fields stop at their own lengths. */
function errorOf(violation: RecipeViolation): DraftErrors {
  switch (violation.field) {
    case 'title':
      return {
        title:
          violation.violation === 'missing'
            ? 'receta.form.error.titulo'
            : 'receta.form.error.titulo.corto',
      };
    case 'activeMinutes':
      return { activeMinutes: 'receta.form.tiempo.activo.error' };
    case 'totalMinutes':
      return {
        totalMinutes:
          violation.violation === 'less_than_active'
            ? 'receta.form.tiempo.total.error.menor'
            : 'receta.form.tiempo.total.error',
      };
    case 'servings':
      return { servings: 'receta.form.raciones.error' };
    // The sheet refuses an ingredient that is wrong, and the form more than 50 of them or 40 steps.
    case 'ingredients':
    case 'steps':
    case 'photoAlt':
      return { ingredients: 'receta.form.error.ingredientes' };
  }
}

export type DraftCheck =
  | { readonly ok: true; readonly request: RecipeRequest }
  | { readonly ok: false; readonly errors: DraftErrors };

/** What `POST /recipes` and `PUT /recipes/{id}` receive, or what is missing or wrong. */
export function checkDraft(draft: RecipeDraft): DraftCheck {
  const result = parseRecipe({
    title: draft.title,
    photoAlt: draft.photoAlt,
    ingredients: draft.ingredients.map(({ name, quantity, unit, note }) => ({
      name,
      quantity,
      unit,
      note,
    })),
    steps: draft.steps.map(({ text }) => text),
    activeMinutes: countOf(draft.activeMinutes),
    totalMinutes: countOf(draft.totalMinutes),
    servings: countOf(draft.servings),
    difficulty: draft.difficulty ?? null,
  });
  if (!result.ok) {
    return {
      ok: false,
      errors: Object.assign({}, ...result.violations.map(errorOf)) as DraftErrors,
    };
  }
  const { recipe } = result;
  return {
    ok: true,
    request: {
      ...recipe,
      ingredients: [...recipe.ingredients],
      steps: [...recipe.steps],
      addedAllergens: [...draft.addedAllergens],
    },
  };
}

export type QuantityErrorId = Extract<
  MessageId,
  'ingrediente.cantidad.error' | 'ingrediente.cantidad.error.falta'
>;

/** What is wrong with the quantity of an ingredient, by the rule of the domain, or nothing. */
export function quantityError(
  quantity: number | null,
  unit: Unit | null,
): QuantityErrorId | undefined {
  const line = { name: 'x', note: '', quantity, unit };
  const checked = checkDraft({
    ...emptyDraft(),
    title: 'xxx',
    ingredients: [{ ...line, key: '', linked: false, contains: [], mayContain: [] }],
  });
  if (checked.ok) return undefined;
  return quantity === null ? 'ingrediente.cantidad.error.falta' : 'ingrediente.cantidad.error';
}

/** A name of the list inside a sentence, as in «1 l de leche»: its capital only starts the list. */
export function asWrittenInside(name: string): string {
  return name.charAt(0).toLocaleLowerCase('es') + name.slice(1);
}

/** The name with which a person found an ingredient: its own, or the other one that fitted. */
export function foundName({ name, matchedName }: FoundIngredient): string {
  return asWrittenInside(matchedName ?? name);
}

/**
 * The ingredient of the list that a text names, if any. Writing «Harina de trigo» by hand is choosing
 * it, as the API will do when it is saved (D-ALLERGENLOCK), so the form never offers to leave out
 * what it has.
 */
export function namedBy(
  text: string,
  found: readonly FoundIngredient[],
): FoundIngredient | undefined {
  const key = ingredientKey(text);
  return found.find(({ name, matchedName }) => ingredientKey(matchedName ?? name) === key);
}
