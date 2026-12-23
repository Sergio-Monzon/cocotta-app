// What the page of a recipe hands to «Mis recetas» in memory, for this page only: never in the
// address, the history or the storage of the browser, because the title of a recipe says something
// about its author (ADR-0012). It is peeked when the screen mounts and cleared by an effect, so that
// React rendering a screen twice in development reads it twice.

/** What was just done with a recipe, which its page says once under the title. */
export type RecipeNotice = 'saved' | 'published';

let deletedTitle: string | undefined;
let notice: RecipeNotice | undefined;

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

/** The form and the review call it once they are done, so that the page of the recipe says «Hecho:». */
export function handOverRecipe(done: RecipeNotice): void {
  notice = done;
}

const readers = new Set<() => void>();

/** What was saved or published after the person left its screen: a page that read it before reads it again. */
export function announceRecipeChange(): void {
  readers.forEach((read) => {
    read();
  });
}

/** Calls `read` each time, until what it gives back is called. */
export function onRecipeChange(read: () => void): () => void {
  readers.add(read);
  return () => {
    readers.delete(read);
  };
}

/** What was just done with the recipe, without clearing it, or nothing. */
export function peekRecipeNotice(): RecipeNotice | undefined {
  return notice;
}

/** The page of the recipe calls it once it has read it: a later visit does not say it again. */
export function clearRecipeNotice(): void {
  notice = undefined;
}
