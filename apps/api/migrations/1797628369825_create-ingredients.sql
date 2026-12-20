-- Up Migration

-- The curated list of ingredients (D-INGLIST, ADR-0015). It is not demo data: without it, no recipe
-- declares the allergens of what it is made of. Another migration fills it, once the PO has reviewed
-- each row.
CREATE TABLE ingredients (
  -- The key of the name with hyphens, such as `harina-de-trigo`, so that the rows of a migration can
  -- be read. It never changes, even if the name does: the recipes point to it.
  id text PRIMARY KEY,
  name text NOT NULL,
  -- The allergens that it always has. A recipe that uses it declares them, and nobody can take them
  -- out (D-ALLERGENLOCK).
  contains text[] NOT NULL,
  -- The ones that some brands have. They declare nothing: the page says to read the label
  -- (D-INGLABEL).
  may_contain text[] NOT NULL,

  CONSTRAINT ingredients_id_form CHECK (id ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  CONSTRAINT ingredients_name_not_blank CHECK (btrim(name) <> ''),
  -- The 14 of Annex II of Regulation (EU) 1169/2011, as the domain names them.
  CONSTRAINT ingredients_allergens_known CHECK (
    contains || may_contain <@ ARRAY[
      'gluten', 'crustaceans', 'eggs', 'fish', 'peanuts', 'soybeans', 'milk', 'nuts', 'celery',
      'mustard', 'sesame', 'sulphites', 'lupin', 'molluscs'
    ]
  ),
  CONSTRAINT ingredients_allergens_apart CHECK (NOT contains && may_contain)
);

-- Every name that finds an ingredient, its own one too: «Patata», «papa» and «papas» are one.
CREATE TABLE ingredient_names (
  -- What the domain makes of the name (`ingredientKey`): no accents, capitals or extra spaces. It is
  -- the primary key, so a name can only mean one ingredient.
  key text CONSTRAINT ingredient_names_pkey PRIMARY KEY,
  ingredient_id text NOT NULL,
  -- The name as it is shown.
  name text NOT NULL,

  CONSTRAINT ingredient_names_key_tidy CHECK (key <> '' AND key = btrim(key)),
  CONSTRAINT ingredient_names_ingredient FOREIGN KEY (ingredient_id) REFERENCES ingredients (id)
);

-- No trigram index: with some hundreds of names, Postgres reads them all faster than an index.

-- Down Migration

DROP TABLE ingredient_names;
DROP TABLE ingredients;
