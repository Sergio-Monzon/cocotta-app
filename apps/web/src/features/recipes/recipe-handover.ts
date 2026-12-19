// What the page of a recipe hands to «Mis recetas» in memory, for this page only: never in the
// address, the history or the storage of the browser, because the title of a recipe says something
// about its author (ADR-0012). It is peeked when the screen mounts and cleared by an effect, so that
// React rendering a screen twice in development reads it twice.

let deletedTitle: string | undefined;
let saved = false;

/** The page of a recipe calls it once the recipe is deleted, so that «Mis recetas» says «Hecho:». */
export function handOverDeletedRecipe(title: string): void {
  deletedTitle = title;
}

/** The title of the recipe that was just deleted, without clearing it, or nothing. */
export function peekDeletedRecipe(): string | undefined {
  return deletedTitle;
}

/** «Mis recetas» calls it once it has read the title: a later visit does not say it again. */
export function clearDeletedRecipe(): void {
  deletedTitle = undefined;
}

/** The form calls it once the recipe is saved, so that its page says «Hecho: receta guardada.». */
export function handOverSavedRecipe(): void {
  saved = true;
}

/** Whether the form just saved the recipe, without clearing it. */
export function peekSavedRecipe(): boolean {
  return saved;
}

/** The page of the recipe calls it once it has read it: a later visit does not say it again. */
export function clearSavedRecipe(): void {
  saved = false;
}
