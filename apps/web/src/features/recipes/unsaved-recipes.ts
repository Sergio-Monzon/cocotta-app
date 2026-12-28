// The recipes that a person was writing and did not save (D-FORMRECOVERY; G2 § 16, rc3). They stay only
// in this browser, for the account that wrote them, because a form can close by accident: the phone
// drops the page, the battery goes or the session expires. They go when the recipe is saved, when the
// person throws them away, with the recipe that they change, and when they sign out or delete their
// account. A photo is never kept.
//
// A browser without storage, or with it full, only loses the recovery: nothing here ever fails.
import { ALLERGEN_IDS, DIFFICULTY_IDS, UNIT_IDS } from '@cocotta/contracts';
import { giveToUnknown } from '@cocotta/domain';
import { z } from 'zod';

import { newKey, type RecipeDraft, timeOfMinutes } from './recipe-draft';

/** Each account has a place of its own: the next one to sign in never writes over this one. */
const placeOf = (account: string) => `cocotta.recipes.unsaved.${account}`;

/** The last ones. Nobody writes more at once, and the storage of the browser is small. */
const MOST = 10;

const allergens = z.array(z.enum(ALLERGEN_IDS));

const time = z.object({ hours: z.string(), minutes: z.string() });

const unsavedSchema = z.object({
  /** Tells it apart: the id of the recipe that it changes, or a random one for a new recipe. */
  key: z.string(),
  /** The recipe that it changes, or `null` if it is a new one. */
  recipeId: z.string().nullable(),
  /** Whether the person had chosen a photo, which is never kept, to say that it is lost. */
  photoChosen: z.boolean().default(false),
  draft: z.object({
    title: z.string(),
    photoAlt: z.string(),
    ingredients: z.array(
      z.object({
        key: z.string(),
        name: z.string(),
        quantity: z.number().nullable(),
        unit: z.enum(UNIT_IDS).nullable(),
        note: z.string(),
        linked: z.boolean(),
        contains: allergens,
        mayContain: allergens,
        addedAllergens: allergens.default([]),
      }),
    ),
    steps: z.array(z.object({ key: z.string(), text: z.string() })),
    totalTime: time.optional(),
    activeTime: time.optional(),
    // Until v0.4.0, the times were the text of their minutes. One copy that did not fit would lose all
    // the others of the account.
    totalMinutes: z.string().optional(),
    activeMinutes: z.string().optional(),
    servings: z.string(),
    difficulty: z.enum(DIFFICULTY_IDS).nullish(),
    // Until v0.4.1, they were all of the recipe, and none of an ingredient.
    addedAllergens: allergens.default([]),
  }),
});

const storedSchema = z.object({ recipes: z.array(unsavedSchema) });

export interface UnsavedRecipe {
  readonly key: string;
  readonly recipeId: string | null;
  readonly photoChosen?: boolean;
  readonly draft: RecipeDraft;
}

/** The keys of another visit could repeat the ones of this one. */
function withNewKeys(draft: z.infer<typeof unsavedSchema>['draft']): RecipeDraft {
  const { totalTime, activeTime, totalMinutes = '', activeMinutes = '', ...others } = draft;
  const { addedAllergens, ...rest } = others;
  return {
    ...rest,
    totalTime: totalTime ?? timeOfMinutes(totalMinutes),
    activeTime: activeTime ?? timeOfMinutes(activeMinutes),
    difficulty: draft.difficulty,
    ingredients: giveToUnknown(draft.ingredients, addedAllergens).map((line) => ({
      ...line,
      key: newKey(),
    })),
    steps: draft.steps.map((step) => ({ ...step, key: newKey() })),
  };
}

/** What `account` left unsaved in this browser, the last one written first. */
export function unsavedRecipes(account: string | undefined): UnsavedRecipe[] {
  if (account === undefined) return [];
  try {
    const stored = storedSchema.safeParse(
      JSON.parse(localStorage.getItem(placeOf(account)) ?? 'null'),
    );
    if (!stored.success) return [];
    return stored.data.recipes.map((recipe) => ({ ...recipe, draft: withNewKeys(recipe.draft) }));
  } catch {
    return [];
  }
}

function store(account: string, recipes: readonly UnsavedRecipe[]): void {
  try {
    const place = placeOf(account);
    if (recipes.length === 0) localStorage.removeItem(place);
    else localStorage.setItem(place, JSON.stringify({ recipes: recipes.slice(0, MOST) }));
  } catch {
    // No storage, or no room in it.
  }
}

/** Keeps what `account` is writing, in place of the copy with the same key. */
export function keepUnsaved(account: string | undefined, recipe: UnsavedRecipe): void {
  if (account === undefined) return;
  const others = unsavedRecipes(account).filter(({ key }) => key !== recipe.key);
  store(account, [recipe, ...others]);
}

/** Throws away one, once it is saved or the person does not want it. */
export function forgetUnsaved(account: string | undefined, key: string): void {
  if (account === undefined) return;
  const all = unsavedRecipes(account);
  const others = all.filter((recipe) => recipe.key !== key);
  if (others.length < all.length) store(account, others);
}

/**
 * The recipe that a copy changes is gone, as when it was deleted on another device: what the person was
 * writing is all that is left of it, so it goes on as a new one.
 */
export function detachUnsaved(account: string | undefined, recipeId: string): void {
  if (account === undefined) return;
  const all = unsavedRecipes(account);
  if (!all.some((recipe) => recipe.recipeId === recipeId)) return;
  store(
    account,
    all.map((recipe) =>
      recipe.recipeId === recipeId
        ? { ...recipe, key: crypto.randomUUID(), recipeId: null }
        : recipe,
    ),
  );
}

/** Throws away every one of `account`, when the person signs out or deletes their account. */
export function forgetAllUnsaved(account: string | undefined): void {
  if (account !== undefined) store(account, []);
}
