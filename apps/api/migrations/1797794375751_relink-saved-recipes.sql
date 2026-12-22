-- Up Migration

-- A name of the list that starts to mean another ingredient corrects the recipes already saved with it,
-- and not only the new ones (D-ALLERGENLOCK): the first version only linked the lines that had none.
-- Nothing to do when a name goes: its lines keep their ingredient, and so its allergens.
CREATE OR REPLACE FUNCTION link_saved_recipes() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  UPDATE recipe_ingredients SET ingredient_id = NEW.ingredient_id
  WHERE name_key = NEW.key AND ingredient_id IS DISTINCT FROM NEW.ingredient_id;
  RETURN NULL;
END;
$$;

DROP TRIGGER ingredient_names_link_saved_recipes ON ingredient_names;
CREATE TRIGGER ingredient_names_link_saved_recipes
AFTER INSERT OR UPDATE OF key, ingredient_id ON ingredient_names
FOR EACH ROW EXECUTE FUNCTION link_saved_recipes();

-- It looks for every line with the name now, linked or not.
DROP INDEX recipe_ingredients_unlinked;
CREATE INDEX recipe_ingredients_by_name ON recipe_ingredients (name_key);

-- And it puts right, once, any line that a name already moved before this migration left behind.
UPDATE recipe_ingredients SET ingredient_id = names.ingredient_id
FROM ingredient_names AS names
WHERE recipe_ingredients.name_key = names.key
  AND recipe_ingredients.ingredient_id IS DISTINCT FROM names.ingredient_id;

-- Down Migration

DROP INDEX recipe_ingredients_by_name;
CREATE INDEX recipe_ingredients_unlinked ON recipe_ingredients (name_key)
  WHERE ingredient_id IS NULL;

DROP TRIGGER ingredient_names_link_saved_recipes ON ingredient_names;
CREATE OR REPLACE FUNCTION link_saved_recipes() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  UPDATE recipe_ingredients SET ingredient_id = NEW.ingredient_id
  WHERE name_key = NEW.key AND ingredient_id IS NULL;
  RETURN NULL;
END;
$$;
CREATE TRIGGER ingredient_names_link_saved_recipes
AFTER INSERT ON ingredient_names
FOR EACH ROW EXECUTE FUNCTION link_saved_recipes();
