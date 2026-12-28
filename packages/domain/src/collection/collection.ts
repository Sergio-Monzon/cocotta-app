/** What a person writes about a collection of recipes, tidied and checked (UXP-4). */
import { lengthOf, tidyLine, tidyParagraphs } from '../recipe/recipe-text.js';

/** In characters. The name is as long as the title of a recipe. */
export const COLLECTION_LIMITS = { name: 80, description: 300 } as const;

export interface CollectionFields {
  readonly name: string;
  /** Empty if nobody describes it. */
  readonly description: string;
  readonly public: boolean;
}

export interface CollectionViolation {
  readonly field: 'name' | 'description';
  readonly violation: 'missing' | 'too_long';
}

export type CollectionResult =
  | { readonly ok: true; readonly collection: CollectionFields }
  | { readonly ok: false; readonly violations: readonly CollectionViolation[] };

/** Tidies the texts of a collection and checks it whole: what to store, or everything wrong. */
export function parseCollection(fields: CollectionFields): CollectionResult {
  const collection: CollectionFields = {
    name: tidyLine(fields.name),
    description: tidyParagraphs(fields.description),
    public: fields.public,
  };
  const violations: CollectionViolation[] = [];
  if (collection.name === '') violations.push({ field: 'name', violation: 'missing' });
  for (const field of ['name', 'description'] as const) {
    if (lengthOf(collection[field]) > COLLECTION_LIMITS[field]) {
      violations.push({ field, violation: 'too_long' });
    }
  }
  return violations.length === 0 ? { ok: true, collection } : { ok: false, violations };
}
