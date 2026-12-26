export interface PublicCollection {
  readonly id: string;
  readonly name: string;
  /** Only the public ones. */
  readonly recipeCount: number;
  /** Of its owner. A collection goes with its account, so there is always one. */
  readonly alias: string;
  readonly description: string;
}

/** A public collection as a profile lists it. */
export interface PublicCollectionSummary extends Pick<
  PublicCollection,
  'id' | 'name' | 'recipeCount'
> {
  /** Of the first recipe saved in it, among the public ones that have a photo. */
  readonly photoKey: string | null;
}

/** A page of those of everyone, each one with the alias of its owner, and where the next one starts. */
export interface PublicCollectionPage {
  readonly collections: (PublicCollectionSummary & Pick<PublicCollection, 'alias'>)[];
  readonly next: string | null;
}

/**
 * What anyone can read (ADR-0019 § 4). As in `PublicRecipes`, nothing here takes an account: the
 * adapter reads from views that hold nothing private. One with no public recipe is not here either: only
 * its owner sees it until it has one.
 */
export interface PublicCollections {
  /** `undefined` for a private one and for one with no public recipe, as for one that never was. */
  find(id: string): Promise<PublicCollection | undefined>;
  /** Those of an alias, in its stored form. The last one created first. */
  list(alias: string): Promise<PublicCollectionSummary[]>;
  /** Those of everyone, the last one created first, from where the page before ended. */
  newest(after?: string): Promise<PublicCollectionPage>;
}

export const PUBLIC_COLLECTIONS = Symbol('PUBLIC_COLLECTIONS');
