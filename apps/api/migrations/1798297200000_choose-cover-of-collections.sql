-- Up Migration

-- The recipe that its owner chose for the photo of a collection (ADR-0019 § 4). It counts while it is in
-- the collection, is public and has a photo. It is no foreign key: a recipe that goes out and comes back,
-- as «Deshacer» does, is still the chosen one, as `collection_recipes` keeps one that is gone.
ALTER TABLE collections ADD COLUMN cover_recipe_id uuid;

-- Whether each recipe is the chosen one, and never the id that the collection keeps: the chosen one may be
-- private, and this view says nothing of those.
CREATE OR REPLACE VIEW public_collection_recipes AS
SELECT
  saved.collection_id,
  saved.recipe_id,
  saved.added_at,
  saved.recipe_id IS NOT DISTINCT FROM collection.cover_recipe_id AS is_cover
FROM collection_recipes AS saved
JOIN collections AS collection ON collection.id = saved.collection_id AND collection.is_public
JOIN recipes AS recipe ON recipe.id = saved.recipe_id AND recipe.published_at IS NOT NULL;

-- Down Migration

DROP VIEW public_collection_recipes;
CREATE VIEW public_collection_recipes AS
SELECT saved.collection_id, saved.recipe_id, saved.added_at
FROM collection_recipes AS saved
JOIN collections AS collection ON collection.id = saved.collection_id AND collection.is_public
JOIN recipes AS recipe ON recipe.id = saved.recipe_id AND recipe.published_at IS NOT NULL;
ALTER TABLE collections DROP COLUMN cover_recipe_id;
