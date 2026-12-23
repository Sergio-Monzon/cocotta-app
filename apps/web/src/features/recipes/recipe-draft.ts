// What a person is writing in the form of a recipe (G2 § 16, rc7 to rc11), before it is a recipe: the
// numbers are still the text of their fields, and each ingredient and each step has a key of its own,
// so that it is still itself after it moves. The rules are those of the domain, the same ones that the
// API applies (ADR-0015); here, each one finds its text in the catalog.
import type { IngredientSearchResponse, RecipeRequest, RecipeResponse } from '@cocotta/contracts';
import { ingredientKey, parseRecipe, publicationGaps, type RecipeViolation } from '@cocotta/domain';

import type { MessageId } from '../../shared/i18n/message-ids';
import type { WrittenTime } from '../../shared/ui/molecules/duration-field/duration-field';

export type Allergen = RecipeResponse['ingredients'][number]['addedAllergens'][number];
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
  /** What the person says that it has, because the list does not know it (D-INGALLERGENS). */
  readonly addedAllergens: readonly Allergen[];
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
  /** As they are written: in hours and minutes, which the recipe keeps as minutes. */
  readonly totalTime: WrittenTime;
  /** The part of it that the person spends cooking. */
  readonly activeTime: WrittenTime;
  readonly servings: string;
  /** `undefined` until the person chooses, and `null` once they choose to leave it out. */
  readonly difficulty: Difficulty | null | undefined;
}

/** The errors of the form, each under its field. */
export interface DraftErrors {
  readonly title?: MessageId;
  readonly ingredients?: MessageId;
  readonly steps?: MessageId;
  readonly difficulty?: MessageId;
  readonly totalTime?: MessageId;
  readonly activeTime?: MessageId;
  readonly servings?: MessageId;
}

export type DraftField = keyof DraftErrors;

/** The fields that can be wrong, in the order of the screen. */
export const DRAFT_FIELDS: readonly DraftField[] = [
  'title',
  'ingredients',
  'steps',
  'difficulty',
  'totalTime',
  'activeTime',
  'servings',
];

let keys = 0;

/** A key that nothing else of this page has. */
export function newKey(): string {
  keys += 1;
  return String(keys);
}

/** A time that nobody has written. */
const NO_TIME: WrittenTime = { hours: '', minutes: '' };

/** Whether something is written in any of the fields of a time. */
export const isWritten = ({ hours, minutes }: WrittenTime) => hours !== '' || minutes !== '';

/** A new recipe, with a first step to write in. */
export function emptyDraft(): RecipeDraft {
  return {
    title: '',
    photoAlt: '',
    ingredients: [],
    steps: [{ key: newKey(), text: '' }],
    totalTime: NO_TIME,
    activeTime: NO_TIME,
    servings: '',
    difficulty: undefined,
  };
}

const textOf = (value: number | null) => (value === null ? '' : String(value));

/** 75 minutes as «1» and «15», and 45 with no hours to write: nothing is rounded. */
function timeOf(minutes: number | null): WrittenTime {
  if (minutes === null) return NO_TIME;
  const [hours, rest] = [Math.floor(minutes / 60), minutes % 60];
  return { hours: textOf(hours || null), minutes: textOf(rest || null) };
}

/** A time that an earlier version kept as the text of its minutes. What is no number stays as it is. */
export function timeOfMinutes(text: string): WrittenTime {
  const minutes = countOf(text);
  return Number.isNaN(minutes) || minutes === 0 ? { hours: '', minutes: text } : timeOf(minutes);
}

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
    totalTime: timeOf(totalMinutes),
    activeTime: timeOf(activeMinutes),
    servings: textOf(servings),
    difficulty: recipe.difficulty ?? undefined,
  };
}

/** A whole number as it is written, also as «10 080»; `null` if empty and `NaN` if it is no number. */
function countOf(text: string): number | null {
  const digits = text.replace(/\s/gu, '');
  if (digits === '') return null;
  return /^\d+$/u.test(digits) ? Number(digits) : Number.NaN;
}

/** The minutes of a time, with any of its fields empty; `null` if both are, `NaN` if one is no number. */
function minutesOf(time: WrittenTime): number | null {
  const [hours, minutes] = [countOf(time.hours), countOf(time.minutes)];
  return hours === null && minutes === null ? null : (hours ?? 0) * 60 + (minutes ?? 0);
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

/** What the person pressed: a button that publishes the recipe, or one that only saves it. */
export type Purpose = 'save' | 'publish';

/** The errors that say what the recipe needs, which end as the button that was pressed. */
const NEEDED = {
  save: {
    title: 'receta.form.error.titulo',
    ingredients: 'receta.form.error.ingredientes',
    steps: 'receta.form.error.pasos',
    difficulty: 'receta.form.error.dificultad',
  },
  publish: {
    title: 'receta.publicar.error.titulo',
    ingredients: 'receta.publicar.error.ingredientes',
    steps: 'receta.publicar.error.pasos',
    difficulty: 'receta.publicar.error.dificultad',
  },
} as const satisfies Record<Purpose, Partial<Record<DraftField, MessageId>>>;

/** What a recipe lacks to be public (ADR-0018 § 2), in the order of the screen. */
export function gapsOf({ steps, difficulty }: RecipeDraft) {
  return publicationGaps({
    steps: steps.map(({ text }) => text.trim()).filter((text) => text !== ''),
    difficulty: difficulty ?? null,
  });
}

/** The text of each violation that the form can show. Its fields stop at their own lengths. */
function errorOf(violation: RecipeViolation, purpose: Purpose): DraftErrors {
  switch (violation.field) {
    case 'title':
      return {
        title:
          violation.violation === 'missing'
            ? NEEDED[purpose].title
            : 'receta.form.error.titulo.corto',
      };
    case 'activeMinutes':
      return { activeTime: 'receta.form.tiempo.activo.error' };
    case 'totalMinutes':
      // Said under the second time, which is the one that the person added.
      return violation.violation === 'less_than_active'
        ? { activeTime: 'receta.form.tiempo.activo.error.mayor' }
        : { totalTime: 'receta.form.tiempo.total.error' };
    case 'servings':
      return { servings: 'receta.form.raciones.error' };
    // The sheet refuses an ingredient that is wrong, and the form more than 50 of them or 40 steps.
    case 'ingredients':
    case 'steps':
    case 'photoAlt':
      return { ingredients: NEEDED[purpose].ingredients };
  }
}

export type DraftCheck =
  | { readonly ok: true; readonly request: RecipeRequest }
  | { readonly ok: false; readonly errors: DraftErrors };

/**
 * What `POST /recipes` and `PUT /recipes/{id}` receive, or what is missing or wrong. With `whole`, also
 * what only a public recipe needs.
 */
export function checkDraft(
  draft: RecipeDraft,
  purpose: Purpose = 'save',
  whole = purpose === 'publish',
): DraftCheck {
  const gaps = whole ? gapsOf(draft) : [];
  const result = parseRecipe({
    title: draft.title,
    photoAlt: draft.photoAlt,
    ingredients: draft.ingredients.map(({ name, quantity, unit, note, addedAllergens }) => ({
      name,
      quantity,
      unit,
      note,
      addedAllergens,
    })),
    steps: draft.steps.map(({ text }) => text),
    activeMinutes: minutesOf(draft.activeTime),
    totalMinutes: minutesOf(draft.totalTime),
    servings: countOf(draft.servings),
    difficulty: draft.difficulty ?? null,
  });
  if (!result.ok || gaps.length > 0) {
    const violations = result.ok ? [] : result.violations;
    return {
      ok: false,
      errors: Object.assign(
        {},
        ...violations.map((violation) => errorOf(violation, purpose)),
        ...gaps.map((gap) => ({ [gap]: NEEDED[purpose][gap] })),
      ) as DraftErrors,
    };
  }
  const { recipe } = result;
  return {
    ok: true,
    request: {
      ...recipe,
      ingredients: recipe.ingredients.map((line) => ({
        ...line,
        addedAllergens: [...line.addedAllergens],
      })),
      steps: [...recipe.steps],
    },
  };
}

/**
 * Whether saving `request` would leave `recipe` as it is, but for the allergens that its author says of an
 * ingredient: those can also go with the publication.
 */
export function changesOnlyAllergens(recipe: RecipeResponse, request: RecipeRequest): boolean {
  const same = (one: RecipeRequest) => [
    ...[one.title, one.photoAlt, one.steps, one.servings, one.activeMinutes, one.totalMinutes],
    one.difficulty,
    one.ingredients.map(({ name, quantity, unit, note }) => [name, quantity, unit, note]),
  ];
  return JSON.stringify(same(recipe)) === JSON.stringify(same(request));
}

/** What is saved now, with the allergens that the person has just said of its unknown ingredients. */
export function withTold(recipe: RecipeResponse, draft: RecipeDraft): RecipeDraft {
  const saved = draftOf(recipe);
  return {
    ...saved,
    ingredients: saved.ingredients.map((line) => {
      const said = draft.ingredients.find(({ name, linked }) => !linked && name === line.name);
      if (line.linked || said === undefined) return line;
      return {
        ...line,
        addedAllergens: [...new Set([...line.addedAllergens, ...said.addedAllergens])],
      };
    }),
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
  const line = { name: 'x', note: '', quantity, unit, addedAllergens: [] };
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
