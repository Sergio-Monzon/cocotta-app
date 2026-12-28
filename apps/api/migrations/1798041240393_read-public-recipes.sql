-- Up Migration

-- What anyone can read, with no session (ADR-0018 § 1). The routes of /public ask only these two
-- views, so a query that forgets who may see a recipe still never finds a private one. A column that
-- the table gains later is not here until somebody adds it: that is the point.

-- No account, only its alias, which is empty once the account is deleted.
CREATE VIEW public_recipes AS
SELECT
  recipe.id,
  account.alias,
  recipe.title,
  recipe.steps,
  recipe.servings,
  recipe.active_minutes,
  recipe.total_minutes,
  recipe.difficulty,
  recipe.added_allergens,
  recipe.photo_alt,
  recipe.photo_key,
  recipe.published_at
FROM recipes AS recipe
LEFT JOIN accounts AS account ON account.id = recipe.account_id
WHERE recipe.published_at IS NOT NULL;

-- Their ingredients, with what the list says today about each one (ADR-0015).
CREATE VIEW public_recipe_ingredients AS
SELECT
  line.recipe_id,
  line.position,
  line.name,
  line.quantity,
  line.unit,
  line.note,
  line.added_allergens,
  line.ingredient_id IS NOT NULL AS linked,
  coalesce(ingredient.contains, '{}') AS contains,
  coalesce(ingredient.may_contain, '{}') AS may_contain
FROM recipe_ingredients AS line
JOIN recipes AS recipe ON recipe.id = line.recipe_id AND recipe.published_at IS NOT NULL
LEFT JOIN ingredients AS ingredient ON ingredient.id = line.ingredient_id;

-- The last ones first, page by page, without reading the private ones.
CREATE INDEX recipes_published ON recipes (published_at DESC, id DESC)
WHERE published_at IS NOT NULL;

-- Down Migration

DROP INDEX recipes_published;
DROP VIEW public_recipe_ingredients;
DROP VIEW public_recipes;
