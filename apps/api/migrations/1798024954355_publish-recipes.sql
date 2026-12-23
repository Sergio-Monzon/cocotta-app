-- Up Migration

-- A recipe is public from this instant, or private if it has none (ADR-0018 § 2). One column, because
-- two, whether it is public and since when, could say different things.
ALTER TABLE recipes
  ADD COLUMN published_at timestamptz,
  -- What the domain asks for before publishing. The title and an ingredient are always there.
  ADD CONSTRAINT recipes_public_is_whole CHECK (
    published_at IS NULL OR (cardinality(steps) > 0 AND difficulty IS NOT NULL)
  );

-- When an account is deleted, its public recipes stay, with their photo, and belong to nobody
-- (D-DELETE, D-KEEPPHOTOS). Only a public one can be without an account.
ALTER TABLE recipes
  ALTER COLUMN account_id DROP NOT NULL,
  ADD CONSTRAINT recipes_private_has_account CHECK (
    account_id IS NOT NULL OR published_at IS NOT NULL
  ),
  DROP CONSTRAINT recipes_account,
  ADD CONSTRAINT recipes_account FOREIGN KEY (account_id) REFERENCES accounts (id)
    ON DELETE SET NULL;

-- The private ones go first, and the key above lets go of the rest. A trigger, so that no query that
-- deletes an account can forget it. It takes every recipe before it looks: one that is becoming private
-- at that moment has to finish, and then it goes too.
CREATE FUNCTION delete_private_recipes() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  PERFORM FROM recipes WHERE account_id = OLD.id FOR UPDATE;
  DELETE FROM recipes WHERE account_id = OLD.id AND published_at IS NULL;
  RETURN OLD;
END;
$$;

CREATE TRIGGER accounts_delete_private_recipes
BEFORE DELETE ON accounts
FOR EACH ROW EXECUTE FUNCTION delete_private_recipes();

-- Down Migration

DROP TRIGGER accounts_delete_private_recipes ON accounts;
DROP FUNCTION delete_private_recipes();

-- Before this, a recipe always had an account: those that nobody has cannot stay. The rest are
-- private again.
DELETE FROM recipes WHERE account_id IS NULL;

ALTER TABLE recipes
  DROP CONSTRAINT recipes_account,
  ADD CONSTRAINT recipes_account FOREIGN KEY (account_id) REFERENCES accounts (id)
    ON DELETE CASCADE,
  DROP CONSTRAINT recipes_private_has_account,
  ALTER COLUMN account_id SET NOT NULL,
  DROP CONSTRAINT recipes_public_is_whole,
  DROP COLUMN published_at;
