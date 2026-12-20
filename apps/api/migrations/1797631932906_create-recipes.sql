-- Up Migration

-- The recipes of each account (ADR-0015). The domain checks every rule and says which one failed;
-- the checks below only stop a value that no rule allows, whatever writes it.
CREATE TABLE recipes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- Every recipe of M3 is private, so it goes with its account. M4 decides what happens to a public
  -- one, which stays as «Usuario eliminado» (D-DELETE).
  account_id text NOT NULL,
  title text NOT NULL,
  -- In order. Nothing searches a single step, so they need no table of their own.
  steps text[] NOT NULL DEFAULT '{}',
  servings smallint,
  active_minutes smallint,
  total_minutes smallint,
  -- The author chooses it (D-DIFFICULTYAUTHOR).
  difficulty text,
  -- Only the allergens that the author adds. Those of the ingredients are read from the list each
  -- time, so that correcting the list corrects every recipe at once (D-ALLERGENLOCK).
  added_allergens text[] NOT NULL DEFAULT '{}',
  photo_alt text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT recipes_account FOREIGN KEY (account_id) REFERENCES accounts (id) ON DELETE CASCADE,
  CONSTRAINT recipes_title_not_blank CHECK (btrim(title) <> ''),
  CONSTRAINT recipes_servings_range CHECK (servings BETWEEN 1 AND 50),
  CONSTRAINT recipes_active_minutes_range CHECK (active_minutes BETWEEN 1 AND 1440),
  CONSTRAINT recipes_total_minutes_range CHECK (total_minutes BETWEEN 1 AND 10080),
  CONSTRAINT recipes_total_not_less_than_active CHECK (total_minutes >= active_minutes),
  CONSTRAINT recipes_difficulty_known CHECK (difficulty IN ('easy', 'medium', 'hard')),
  -- The 14 of Annex II of Regulation (EU) 1169/2011, as in `ingredients`.
  CONSTRAINT recipes_added_allergens_known CHECK (
    added_allergens <@ ARRAY[
      'gluten', 'crustaceans', 'eggs', 'fish', 'peanuts', 'soybeans', 'milk', 'nuts', 'celery',
      'mustard', 'sesame', 'sulphites', 'lupin', 'molluscs'
    ]
  )
);

-- «Mis recetas»: those of an account, the last one saved first.
CREATE INDEX recipes_by_account ON recipes (account_id, updated_at DESC);

CREATE TRIGGER recipes_updated_at
BEFORE UPDATE ON recipes
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Each line of a recipe (D-INGLINE).
CREATE TABLE recipe_ingredients (
  recipe_id uuid NOT NULL,
  -- Its place in the recipe, from 0.
  position smallint NOT NULL,
  -- As the person wrote or chose it, such as «huevos».
  name text NOT NULL,
  -- What the domain makes of the name (`ingredientKey`), which finds it in the list. Empty if the
  -- name has no letters.
  name_key text NOT NULL,
  -- The ingredient of the list that the name means, if any. The list cannot lose one in use.
  ingredient_id text,
  quantity numeric(7, 2),
  unit text,
  note text NOT NULL DEFAULT '',

  PRIMARY KEY (recipe_id, position),
  CONSTRAINT recipe_ingredients_recipe FOREIGN KEY (recipe_id) REFERENCES recipes (id)
    ON DELETE CASCADE,
  CONSTRAINT recipe_ingredients_ingredient FOREIGN KEY (ingredient_id) REFERENCES ingredients (id),
  CONSTRAINT recipe_ingredients_name_not_blank CHECK (btrim(name) <> ''),
  CONSTRAINT recipe_ingredients_quantity_positive CHECK (quantity > 0),
  CONSTRAINT recipe_ingredients_unit_known CHECK (
    unit IN (
      'g', 'kg', 'ml', 'l', 'tablespoon', 'teaspoon', 'cup', 'unit', 'clove', 'pinch', 'to_taste'
    )
  ),
  -- Every unit needs a quantity, except «al gusto», which takes none.
  CONSTRAINT recipe_ingredients_unit_with_quantity CHECK (
    unit IS NULL OR (unit = 'to_taste') = (quantity IS NULL)
  )
);

-- Finds the lines that a new name of the list means.
CREATE INDEX recipe_ingredients_unlinked ON recipe_ingredients (name_key)
  WHERE ingredient_id IS NULL;

-- A name that enters the list links the recipes already saved with it, so that they declare its
-- allergens from then on (D-ALLERGENLOCK). A trigger, because every later migration of the list
-- would have to remember it.
CREATE FUNCTION link_saved_recipes() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  UPDATE recipe_ingredients SET ingredient_id = NEW.ingredient_id
  WHERE name_key = NEW.key AND ingredient_id IS NULL;
  RETURN NULL;
END;
$$;

CREATE TRIGGER ingredient_names_link_saved_recipes
AFTER INSERT ON ingredient_names
FOR EACH ROW EXECUTE FUNCTION link_saved_recipes();

-- Down Migration

DROP TRIGGER ingredient_names_link_saved_recipes ON ingredient_names;
DROP FUNCTION link_saved_recipes;

DROP TABLE recipe_ingredients;
DROP TABLE recipes;
