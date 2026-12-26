-- Up Migration

-- A public collection shows the photo of the first recipe that its owner saved in it (ADR-0019 § 4), so
-- the view says when each one was saved. It is only for the order: no answer carries it.
CREATE OR REPLACE VIEW public_collection_recipes AS
SELECT saved.collection_id, saved.recipe_id, saved.added_at
FROM collection_recipes AS saved
JOIN collections AS collection ON collection.id = saved.collection_id AND collection.is_public
JOIN recipes AS recipe ON recipe.id = saved.recipe_id AND recipe.published_at IS NOT NULL;

-- Down Migration

-- Postgres cannot take a column out of a view that it replaces.
DROP VIEW public_collection_recipes;
CREATE VIEW public_collection_recipes AS
SELECT saved.collection_id, saved.recipe_id
FROM collection_recipes AS saved
JOIN collections AS collection ON collection.id = saved.collection_id AND collection.is_public
JOIN recipes AS recipe ON recipe.id = saved.recipe_id AND recipe.published_at IS NOT NULL;
