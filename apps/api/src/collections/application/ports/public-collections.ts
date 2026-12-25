/** A public collection as a profile lists it. */
export interface PublicCollectionSummary {
  readonly id: string;
  readonly name: string;
  /** Only the public ones. */
  readonly recipeCount: number;
}

export interface PublicCollection extends PublicCollectionSummary {
  /** Of its owner. A collection goes with its account, so there is always one. */
  readonly alias: string;
  readonly description: string;
}

/**
 * What anyone can read (ADR-0019 § 4). As in `PublicRecipes`, nothing here takes an account: the
 * adapter reads from views that hold nothing private.
 */
export interface PublicCollections {
  /** Also one with no public recipe left. `undefined` for a private one, as for one that never was. */
  find(id: string): Promise<PublicCollection | undefined>;
  /** Those of an alias, in its stored form, that have some public recipe. The last one created first. */
  list(alias: string): Promise<PublicCollectionSummary[]>;
}

export const PUBLIC_COLLECTIONS = Symbol('PUBLIC_COLLECTIONS');
