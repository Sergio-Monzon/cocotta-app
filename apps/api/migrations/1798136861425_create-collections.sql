-- Up Migration

-- The collections of recipes of each account (ADR-0019). The domain checks every rule and says which
-- one failed; the checks below only stop a value that no rule allows, whatever writes it.
CREATE TABLE collections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id text NOT NULL,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  is_public boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT collections_account FOREIGN KEY (account_id) REFERENCES accounts (id)
    ON DELETE CASCADE,
  CONSTRAINT collections_name_not_blank CHECK (btrim(name) <> '')
);

-- Those of an account, the last one created first.
CREATE INDEX collections_by_account ON collections (account_id, created_at DESC);

-- Which recipes each one keeps: where they are, never a copy.
CREATE TABLE collection_recipes (
  collection_id uuid NOT NULL,
  -- With no foreign key on purpose: when its author deletes the recipe, this row stays, and the
  -- collection says that it is no longer available (c7).
  recipe_id uuid NOT NULL,
  added_at timestamptz NOT NULL DEFAULT now(),

  PRIMARY KEY (collection_id, recipe_id),
  CONSTRAINT collection_recipes_collection FOREIGN KEY (collection_id) REFERENCES collections (id)
    ON DELETE CASCADE
);

-- Down Migration

DROP TABLE collection_recipes;
DROP TABLE collections;
