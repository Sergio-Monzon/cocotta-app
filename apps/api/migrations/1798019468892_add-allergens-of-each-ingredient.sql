-- Up Migration

-- The allergens that the author gives to an ingredient that the list does not know (D-INGALLERGENS,
-- ADR-0018 § 3). Before, they were only of the whole recipe, in `recipes.added_allergens`.
--
-- This only adds the column. The ones already saved stay where they are, and the API shares them out
-- when it reads the recipe: for some seconds of each deploy, the API of before works with this table
-- (ADR-0007), and it would show those recipes without the allergens that left their place.
ALTER TABLE recipe_ingredients
  ADD COLUMN added_allergens text[] NOT NULL DEFAULT '{}',
  -- The 14 of Annex II of Regulation (EU) 1169/2011, as in `recipes`.
  ADD CONSTRAINT recipe_ingredients_added_allergens_known CHECK (
    added_allergens <@ ARRAY[
      'gluten', 'crustaceans', 'eggs', 'fish', 'peanuts', 'soybeans', 'milk', 'nuts', 'celery',
      'mustard', 'sesame', 'sulphites', 'lupin', 'molluscs'
    ]
  );

-- Down Migration

-- They go back to the whole recipe first, so that none is lost.
UPDATE recipes SET added_allergens = ARRAY(
  SELECT DISTINCT allergen FROM (
    SELECT unnest(recipes.added_allergens)
    UNION ALL
    SELECT unnest(line.added_allergens) FROM recipe_ingredients AS line
    WHERE line.recipe_id = recipes.id
  ) AS every (allergen)
)
WHERE EXISTS (
  SELECT FROM recipe_ingredients AS line
  WHERE line.recipe_id = recipes.id AND line.added_allergens <> '{}'
);

ALTER TABLE recipe_ingredients DROP COLUMN added_allergens;
