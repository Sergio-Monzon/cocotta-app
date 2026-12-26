-- Up Migration

-- The image of a person (D-AVATAR): one of our drawings, a photo of their own, or, with neither, the
-- initial of their alias, which nobody stores. The photo is only the random name of its file, as in
-- `recipes` (ADR-0016), and its column has the same name so that the same trigger discards it.
ALTER TABLE accounts
  ADD COLUMN avatar_drawing text
    CONSTRAINT accounts_avatar_drawing_known CHECK (avatar_drawing IN (
      'tomato', 'lemon', 'avocado', 'broccoli', 'onion', 'carrot', 'pumpkin', 'chef_hat'
    )),
  ADD COLUMN photo_key uuid CONSTRAINT accounts_photo_key_unique UNIQUE,
  ADD CONSTRAINT accounts_avatar_only_one CHECK (avatar_drawing IS NULL OR photo_key IS NULL);

-- Another image, or deleting the account, discards the photo in the same transaction.
CREATE TRIGGER accounts_discard_photo
AFTER DELETE OR UPDATE OF photo_key ON accounts
FOR EACH ROW EXECUTE FUNCTION discard_replaced_photo();

-- Who anyone can read about (ADR-0018 § 1): only people with a public recipe, or with a public collection
-- that has one, also of someone else. Of the others, not even their image.
CREATE VIEW public_profiles AS
SELECT
  account.alias,
  account.avatar_drawing,
  account.photo_key,
  (
    SELECT count(*)::int
    FROM recipes AS recipe
    WHERE recipe.account_id = account.id AND recipe.published_at IS NOT NULL
  ) AS recipe_count
FROM accounts AS account
WHERE
  EXISTS (
    SELECT FROM recipes AS recipe
    WHERE recipe.account_id = account.id AND recipe.published_at IS NOT NULL
  )
  OR EXISTS (
    SELECT FROM public_collections AS collection
    JOIN public_collection_recipes AS saved ON saved.collection_id = collection.id
    WHERE collection.alias = account.alias
  );

-- Down Migration

DROP VIEW public_profiles;
-- The trigger notes every photo, so that no file stays behind without a name.
UPDATE accounts SET photo_key = NULL WHERE photo_key IS NOT NULL;
DROP TRIGGER accounts_discard_photo ON accounts;
ALTER TABLE accounts
  DROP CONSTRAINT accounts_avatar_only_one,
  DROP COLUMN photo_key,
  DROP COLUMN avatar_drawing;
