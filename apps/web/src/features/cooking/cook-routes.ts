import { recipeHref } from '../recipes/recipe-routes';

// The addresses of «Cocinar ahora» (S3 and S8 of M5), and what their entries of the history carry: which
// step is on screen and whether the page of the recipe is behind. Never anything about the recipe.

/**
 * The steps of a recipe and the screen at their end. They are one route, so that going from one to the
 * other, also with «Atrás», asks for nothing again.
 */
export const COOK_PATHS = /^\/recipes\/(?<id>[^/]+)\/cook(?:\/(?<end>done))?\/?$/iu;

/** The address of the steps of a recipe. */
export function cookHref(id: string): string {
  return `${recipeHref(id)}/cook`;
}

/** The address of the screen at the end. */
export function cookDoneHref(id: string): string {
  return `${cookHref(id)}/done`;
}

const FROM_RECIPE = 'cook-from-recipe';
const FROM_STEPS = 'cook-done-from-steps';

/** The state of the entry of the steps that «Cocinar ahora» opens: the page of the recipe is one back. */
export const COOK_FROM_RECIPE_STATE = Object.freeze({ cocotta: FROM_RECIPE });

const has = (state: unknown, mark: string): boolean =>
  typeof state === 'object' && state !== null && 'cocotta' in state && state.cocotta === mark;

/** Whether the page of the recipe opened the steps, so that it is one back in the history. */
export function openedFromRecipe(state: unknown): boolean {
  return has(state, FROM_RECIPE);
}

/** The state of the entry of the steps with another one on screen, counted from 0. */
export function stepState(state: unknown, step: number) {
  return { ...(openedFromRecipe(state) && COOK_FROM_RECIPE_STATE), step };
}

/** The step on screen, counted from 0: the first one, unless the entry says another that the recipe has. */
export function stepFrom(state: unknown, steps: number): number {
  if (typeof state !== 'object' || state === null || !('step' in state)) return 0;
  // Its author may have taken some out since.
  return Number.isInteger(state.step) ? Math.min(Math.max(state.step as number, 0), steps - 1) : 0;
}

/** Whether the person was already cooking in that entry, on a step or at the end, and did not just arrive. */
export function hasBegun(state: unknown): boolean {
  return (typeof state === 'object' && state !== null && 'step' in state) || has(state, FROM_STEPS);
}

/** The state of the entry of the end that «Terminar» opens: the steps are one back. */
export function doneState(steps: unknown) {
  return { cocotta: FROM_STEPS, recipe: openedFromRecipe(steps) };
}

/** How many entries of the history the end has behind it, up to the steps and up to the recipe. */
export function behindTheEnd(state: unknown): {
  readonly steps: boolean;
  readonly recipe: boolean;
} {
  const steps = has(state, FROM_STEPS);
  return { steps, recipe: steps && (state as { recipe?: unknown }).recipe === true };
}
