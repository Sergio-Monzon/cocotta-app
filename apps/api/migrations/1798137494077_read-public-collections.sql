-- Up Migration

-- What anyone can read of a collection, with no session (ADR-0019 § 4). As with the recipes, the routes
-- of /public ask only these views, so what is private is not there to be found (ADR-0018 § 1).

CREATE VIEW public_collections AS
SELECT
  collection.id,
  account.alias,
  collection.name,
  collection.description,
  collection.created_at
FROM collections AS collection
JOIN accounts AS account ON account.id = collection.account_id
WHERE collection.is_public;

-- Which public recipes each public collection has. A private one is not here, not even its id.
CREATE VIEW public_collection_recipes AS
SELECT saved.collection_id, saved.recipe_id
FROM collection_recipes AS saved
JOIN collections AS collection ON collection.id = saved.collection_id AND collection.is_public
JOIN recipes AS recipe ON recipe.id = saved.recipe_id AND recipe.published_at IS NOT NULL;

-- Down Migration

DROP VIEW public_collection_recipes;
DROP VIEW public_collections;
