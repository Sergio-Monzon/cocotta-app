-- Up Migration

-- «Marcar como cocinada» (COM-3, ADR-0021). The API decides which marks are allowed, and says why not;
-- the index below only stops two that count for the same recipe and day, whatever writes them.
CREATE TABLE recipe_marks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id text NOT NULL,
  -- With no foreign key on purpose: whoever cooked a recipe keeps it in their level when its author
  -- deletes it.
  recipe_id uuid NOT NULL,
  -- The day that it was for the account when it made the mark, which does not change with its zone.
  day date NOT NULL,
  created_at timestamptz NOT NULL,
  -- A withdrawn mark stays, and only counts for the 15 of the day and the first of the week (PO-23).
  withdrawn_at timestamptz,

  CONSTRAINT recipe_marks_account FOREIGN KEY (account_id) REFERENCES accounts (id)
    ON DELETE CASCADE
);

-- One a day for each recipe (PO-22.1). Its first columns also find every mark that counts of an account.
CREATE UNIQUE INDEX recipe_marks_one_a_day ON recipe_marks (account_id, recipe_id, day)
  WHERE withdrawn_at IS NULL;

-- The marks of an account, also the withdrawn ones, and its cascade.
CREATE INDEX recipe_marks_by_account ON recipe_marks (account_id, day);

-- Who cooked a recipe, for its counter.
CREATE INDEX recipe_marks_by_recipe ON recipe_marks (recipe_id) WHERE withdrawn_at IS NULL;

-- How many people cooked each recipe and deleted their account later. Deleting the account deletes its
-- marks, and the counter keeps the person as a number, with nothing that says who it was. It is not a
-- column of `recipes`, because writing there moves the date of the recipe of someone else.
CREATE TABLE recipe_former_cooks (
  recipe_id uuid PRIMARY KEY,
  people integer NOT NULL,

  CONSTRAINT recipe_former_cooks_recipe FOREIGN KEY (recipe_id) REFERENCES recipes (id)
    ON DELETE CASCADE,
  CONSTRAINT recipe_former_cooks_people_positive CHECK (people > 0)
);

-- A trigger, so that no query that deletes an account can forget it. It needs the recipes to still have
-- their author, whose own marks never count, and the key of `recipes` only lets go of them after the
-- row is gone.
CREATE FUNCTION keep_former_cooks() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  -- Its own recipes and the ones that it cooked, always in the same order: two people who cooked for
  -- each other can delete their accounts at once, and each would wait for the other for ever. It runs
  -- before `accounts_delete_private_recipes`, which takes its own ones again: the triggers of an event
  -- go by name.
  PERFORM FROM recipes
  WHERE account_id = OLD.id
    OR id IN (
      SELECT recipe_id FROM recipe_marks WHERE account_id = OLD.id AND withdrawn_at IS NULL
    )
  ORDER BY id
  FOR UPDATE;

  INSERT INTO recipe_former_cooks AS former (recipe_id, people)
  SELECT id, 1 FROM recipes
  WHERE account_id IS DISTINCT FROM OLD.id
    AND id IN (
      SELECT recipe_id FROM recipe_marks WHERE account_id = OLD.id AND withdrawn_at IS NULL
    )
  ON CONFLICT (recipe_id) DO UPDATE SET people = former.people + 1;
  RETURN OLD;
END;
$$;

CREATE TRIGGER accounts_count_former_cooks
BEFORE DELETE ON accounts
FOR EACH ROW EXECUTE FUNCTION keep_former_cooks();

-- Down Migration

DROP TRIGGER accounts_count_former_cooks ON accounts;
DROP FUNCTION keep_former_cooks();
DROP TABLE recipe_former_cooks;
DROP TABLE recipe_marks;
