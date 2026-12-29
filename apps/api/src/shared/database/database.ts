import type { Allergen, Difficulty, Unit } from '@cocotta/domain';
import { Kysely, PostgresDialect, type ColumnType, type Generated } from 'kysely';
import { Pool, types, type CustomTypesConfig } from 'pg';

import type { AvatarDrawing } from '../avatars/avatar.js';

// The tables that Kysely knows about, one per migration that creates a table. A query against any
// other table does not compile. A new table, or a new column, joins this type with its migration,
// and `test/integration/database/schema.test.ts` fails until both say the same.

/** Every alias key ever used, active or retired, which is never deleted (ADR-0013). */
export interface AliasKeysTable {
  /** The UTS #39 skeleton of the alias, computed by the domain. Never shown. */
  key: string;
}

/** The two answers of 17a, the values of `onboarding.opcion` (G2 § 4). */
export type OnboardingAnswer = 'gusto' | 'diario';

/** The choices of ACC-1 as the device stores them, in their shape v1 (ADR-0010). */
export interface AccessibilityPreferences {
  v: 1;
  theme: 'system' | 'light' | 'dark';
  contrast: 'system' | 'normal' | 'more';
  motion: 'system' | 'full' | 'reduce';
  textScale: 1 | 1.25 | 1.5 | 1.75 | 2;
}

export interface AccountsTable {
  /** The uid that the API generates and Identity Platform reuses (ADR-0011). */
  id: string;
  /** The stored form, shown after its «@» (ADR-0013). */
  alias: string;
  alias_key: string;
  /** The sign-up counts as a change (D-ALIASFIRST). */
  alias_changed_at: Date;
  /** An IANA name, such as `Europe/Madrid`. */
  time_zone: string;
  /** The zone that takes over on `pending_time_zone_starts_on` (D-TZ). */
  pending_time_zone: string | null;
  /** A local day, as `YYYY-MM-DD`, in the current zone of the account. */
  pending_time_zone_starts_on: string | null;
  onboarding_answer: OnboardingAnswer | null;
  /** None until the first sign-in takes those of the device (D-ACCSYNC). */
  accessibility_preferences: AccessibilityPreferences | null;
  /** One of our drawings (D-AVATAR). With neither this nor a photo, the initial of the alias. */
  avatar_drawing: AvatarDrawing | null;
  /** The random name of the photo of the person, never together with a drawing (ADR-0016). */
  photo_key: string | null;
  /** Only the README account has it, and then nothing can delete the row (D-DELETE). */
  deletion_protected: Generated<boolean>;
  created_at: Generated<Date>;
  /** A trigger moves it on every update. */
  updated_at: Generated<Date>;
}

/** The sign-up codes (ADR-0011). */
export interface InvitationsTable {
  /** The 32 bytes of the SHA-256 of the code, never the code. */
  code_hash: Buffer;
  created_at: Date;
  /** The first instant at which the code no longer works: 14 days after `created_at`, at most. */
  expires_at: Date;
  used_at: Date | null;
  /** Sign-ups that failed because the email already had an account. The third spends the code. */
  taken_email_attempts: Generated<number>;
}

/** The curated list of ingredients (ADR-0015). */
export interface IngredientsTable {
  /** The key of its name with hyphens, which never changes. */
  id: string;
  name: string;
  /** What it always has, and a recipe that uses it declares (D-ALLERGENLOCK). */
  contains: Allergen[];
  /** What some brands have: only a reason to read the label (D-INGLABEL). */
  may_contain: Allergen[];
}

/** Every name that finds an ingredient, its own one too. */
export interface IngredientNamesTable {
  /** The `ingredientKey` of the name: a name means one ingredient. */
  key: string;
  ingredient_id: string;
  name: string;
}

/** The recipes (ADR-0015). */
export interface RecipesTable {
  id: Generated<string>;
  /** Empty only in a public recipe whose account was deleted (D-DELETE). */
  account_id: string | null;
  title: string;
  steps: Generated<string[]>;
  servings: number | null;
  active_minutes: number | null;
  total_minutes: number | null;
  difficulty: Difficulty | null;
  /** Those of a recipe of before v0.5.0. Now each unknown ingredient has its own (ADR-0018 § 3). */
  added_allergens: Generated<Allergen[]>;
  photo_alt: Generated<string>;
  /** The random name of the two files of its photo, if it has one (ADR-0016). */
  photo_key: string | null;
  /** Since when it is public, or empty if it is private (ADR-0018). */
  published_at: Date | null;
  created_at: Generated<Date>;
  /** A trigger moves it on every update. */
  updated_at: Generated<Date>;
}

/** The files that nobody uses any more, until the storage has deleted them (ADR-0016). */
export interface DiscardedPhotosTable {
  key: string;
  /** An hour later for an upload that is still arriving. */
  delete_after: Generated<Date>;
}

/** Each photo that an account stored, for its quota in a day (ADR-0017). */
export interface PhotoUploadsTable {
  account_id: string;
  uploaded_at: Generated<Date>;
}

/** Each line of a recipe (D-INGLINE). */
export interface RecipeIngredientsTable {
  recipe_id: string;
  /** Its place, from 0. */
  position: number;
  /** As the person wrote or chose it. */
  name: string;
  /** What `ingredientKey` makes of the name. */
  name_key: string;
  /** The ingredient of the list that the name means, if any. The database links it later too. */
  ingredient_id: string | null;
  /** `numeric`, which `pg` reads as text. */
  quantity: ColumnType<string | null, number | null | undefined, number | null>;
  unit: Unit | null;
  note: Generated<string>;
  /** What the author says that it has. What the list knows is never here. */
  added_allergens: Generated<Allergen[]>;
}

/** The collections of recipes of each account (ADR-0019). */
export interface CollectionsTable {
  id: Generated<string>;
  account_id: string;
  name: string;
  description: Generated<string>;
  is_public: Generated<boolean>;
  created_at: Generated<Date>;
  /** The recipe that its owner chose for its photo. It may no longer be in it, or be there at all. */
  cover_recipe_id: string | null;
}

/** The recipes that each collection keeps. */
export interface CollectionRecipesTable {
  collection_id: string;
  /** It may name a recipe that is no longer there: its row stays, so that the collection says it. */
  recipe_id: string;
  added_at: Generated<Date>;
}

/** The recipes that each account cooked, and when (ADR-0021). */
export interface RecipeMarksTable {
  id: Generated<string>;
  account_id: string;
  /** It may name a recipe that is no longer there: whoever cooked it keeps it in their level. */
  recipe_id: string;
  /** `YYYY-MM-DD`, in the time zone that the account had when it made the mark. */
  day: string;
  created_at: Date;
  /** A withdrawn mark only counts for the marks of the day and the first of the week. */
  withdrawn_at: Date | null;
}

/** How many people cooked each recipe and deleted their account later. A trigger writes it. */
export interface RecipeFormerCooksTable {
  recipe_id: string;
  people: number;
}

/** The view of what anyone can read of a recipe (ADR-0018). Nothing writes to it. */
export interface PublicRecipesView {
  id: string;
  /** Empty once the account of its author was deleted. */
  alias: string | null;
  title: string;
  steps: string[];
  servings: number | null;
  active_minutes: number | null;
  total_minutes: number | null;
  difficulty: Difficulty | null;
  added_allergens: Allergen[];
  photo_alt: string;
  photo_key: string | null;
  /** Only for the order and its cursor, the one place where an answer carries it. */
  published_at: Date;
}

/** The view of the lines of those recipes, with what the list says of each. Nothing writes to it. */
export interface PublicRecipeIngredientsView {
  recipe_id: string;
  position: number;
  name: string;
  /** A number, because it is only read inside JSON (`KyselyPublicRecipes`). */
  quantity: number | null;
  unit: Unit | null;
  note: string;
  added_allergens: Allergen[];
  linked: boolean;
  contains: Allergen[];
  may_contain: Allergen[];
}

/** The view of the people that anyone can read about, who published something (ADR-0018). */
export interface PublicProfilesView {
  alias: string;
  avatar_drawing: AvatarDrawing | null;
  photo_key: string | null;
  recipe_count: number;
}

/** The view of what anyone can read of a collection (ADR-0019). Nothing writes to it. */
export interface PublicCollectionsView {
  id: string;
  alias: string;
  name: string;
  description: string;
  /** Only for the order. */
  created_at: Date;
}

/** The view of which public recipes each public collection has. Nothing writes to it. */
export interface PublicCollectionRecipesView {
  collection_id: string;
  recipe_id: string;
  /** Only for the order. */
  added_at: Date;
  /** Whether its owner chose it for the photo of the collection. Only for the order too. */
  is_cover: boolean;
}

export interface Database {
  accounts: AccountsTable;
  alias_keys: AliasKeysTable;
  collection_recipes: CollectionRecipesTable;
  collections: CollectionsTable;
  discarded_photos: DiscardedPhotosTable;
  ingredient_names: IngredientNamesTable;
  ingredients: IngredientsTable;
  invitations: InvitationsTable;
  photo_uploads: PhotoUploadsTable;
  public_collection_recipes: PublicCollectionRecipesView;
  public_collections: PublicCollectionsView;
  public_profiles: PublicProfilesView;
  public_recipe_ingredients: PublicRecipeIngredientsView;
  public_recipes: PublicRecipesView;
  recipe_former_cooks: RecipeFormerCooksTable;
  recipe_ingredients: RecipeIngredientsTable;
  recipe_marks: RecipeMarksTable;
  recipes: RecipesTable;
}

// Neon's free plan suspends the database when nobody uses it, and it needs a few seconds to wake.
// This gives it time, and still fails a query that would otherwise wait forever on a database that
// does not answer.
const CONNECTION_TIMEOUT_MILLIS = 10_000;

// Cloud Run runs at most 3 instances of the API, so the demo never opens more than 15 connections.
const MAX_CONNECTIONS = 5;

/** Turns the text of a column, as Postgres sends it, into its value. `pg` types it as `any`. */
type ParseColumn = (value: string) => unknown;

/**
 * How this pool reads each type of column, which is how `pg` reads them all, but for `date`. A
 * `date` is a day of the calendar, such as the day a time zone starts on (D-TZ), and `pg` would make
 * it a `Date` at midnight in the zone of the server, which can be another day somewhere else. Here
 * it stays the text that Postgres sends, `YYYY-MM-DD`.
 */
const COLUMN_TYPES: CustomTypesConfig = {
  getTypeParser: (id, format): ParseColumn =>
    id === types.builtins.DATE
      ? (value: string) => value
      : (types.getTypeParser(id, format) as ParseColumn),
};

/**
 * The pool opens connections on the first query. Call `destroy()` to close them. The tests shorten
 * the time limit, so that they do not wait 10 seconds for a database that never answers.
 */
export function createDatabase(
  connectionString: string,
  {
    connectionTimeoutMillis = CONNECTION_TIMEOUT_MILLIS,
  }: { connectionTimeoutMillis?: number } = {},
): Kysely<Database> {
  const pool = new Pool({
    connectionString,
    connectionTimeoutMillis,
    max: MAX_CONNECTIONS,
    types: COLUMN_TYPES,
  });
  // Postgres can drop a connection while it sits idle, for example when it restarts. `pg` reports
  // that here and discards the connection, so the next query opens a new one. Without a listener,
  // the `error` event would crash the whole process.
  pool.on('error', (error) => {
    console.error(`Lost an idle database connection: ${error.message}`);
  });
  return new Kysely<Database>({ dialect: new PostgresDialect({ pool }) });
}
