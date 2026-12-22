-- Up Migration

-- The photo of each recipe (ADR-0016). Only the random name of its two files: the files live in the
-- storage, and the name says nothing about the recipe or the account.
ALTER TABLE recipes ADD COLUMN photo_key uuid CONSTRAINT recipes_photo_key_unique UNIQUE;

-- The files that nobody uses any more, waiting to be deleted from the storage. The database and the
-- storage cannot change at once, so the name is written here first, with the change that leaves the
-- file behind, and it goes only when the file is gone.
CREATE TABLE discarded_photos (
  key uuid PRIMARY KEY,
  -- An upload writes its name here before it stores anything, for an hour later: if the API stops
  -- halfway, the file does not stay behind, and nobody deletes it while it is still arriving.
  delete_after timestamptz NOT NULL DEFAULT now()
);

-- Whatever leaves a photo behind, also deleting the account of its recipe, discards it in the same
-- transaction. A trigger, so that no query can forget it.
CREATE FUNCTION discard_replaced_photo() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.photo_key IS NOT NULL
    AND (TG_OP = 'DELETE' OR NEW.photo_key IS DISTINCT FROM OLD.photo_key)
  THEN
    INSERT INTO discarded_photos (key) VALUES (OLD.photo_key) ON CONFLICT DO NOTHING;
  END IF;
  RETURN NULL;
END;
$$;

CREATE TRIGGER recipes_discard_photo
AFTER DELETE OR UPDATE OF photo_key ON recipes
FOR EACH ROW EXECUTE FUNCTION discard_replaced_photo();

-- Down Migration

DROP TRIGGER recipes_discard_photo ON recipes;
DROP FUNCTION discard_replaced_photo();
DROP TABLE discarded_photos;
ALTER TABLE recipes DROP COLUMN photo_key;
