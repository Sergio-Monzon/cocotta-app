// The addresses of the collections (ADR-0019, ADR-0012). They carry the id of a collection and nothing
// about it or its owner.

/** «Tu recetario» (c1 of M4), which the tab «Recetario» opens. */
export const COOKBOOK_PATH = '/cookbook';

/** «Nueva colección» (c3). */
export const NEW_COLLECTION_PATH = '/collections/new';

/** The page of a collection (c7), as a pattern for the router. */
export const COLLECTION_PATH = '/collections/:id';

/** The form that changes a collection (c8), as a pattern for the router. */
export const EDIT_COLLECTION_PATH = '/collections/:id/edit';

/** The address of a collection. */
export function collectionHref(id: string): string {
  return `/collections/${encodeURIComponent(id)}`;
}

/** The address of the form that changes a collection. */
export function editCollectionHref(id: string): string {
  return `${collectionHref(id)}/edit`;
}

const FROM_COLLECTION = 'collection-form-from-collection';

/** The state of the entry of the form that «Editar la colección» opens: its page is one back. */
export const FROM_COLLECTION_STATE = Object.freeze({ cocotta: FROM_COLLECTION });

/** Whether the page of the collection opened its form, and is the one before it in the history. */
export function openedFromCollection(state: unknown): boolean {
  return (
    typeof state === 'object' &&
    state !== null &&
    'cocotta' in state &&
    state.cocotta === FROM_COLLECTION
  );
}
