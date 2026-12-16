-- Up Migration

-- Every alias key ever used, active or retired, in one table (ADR-0013 § 6). The key is the UTS #39
-- skeleton of the alias, which the domain computes, and it is only ever compared, never shown.
--
-- Nothing else is kept, not even when the key arrived: with the dates of each account, that would
-- tell whose a retired key was, and a retired key must not say whose it was (ADR-0013, P-49).
--
-- `COLLATE "C"`: keys are compared byte for byte, so their index does not depend on the language
-- rules of the operating system, which an update can change, leaving a text index out of order.
CREATE TABLE alias_keys (
  key text COLLATE "C" PRIMARY KEY,
  CONSTRAINT alias_keys_key_not_empty CHECK (key <> '')
);

-- A key is never freed (PO-21.2, D-ALIASCHANGE): deleting a row, or changing its text, would let
-- someone take an alias that belonged to someone else. The API never does either, and this stops
-- any query that tries, also a mistake in the code. Account deletion leaves the key here too.
CREATE FUNCTION refuse_alias_key_change() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'alias keys are never deleted or changed (ADR-0013)'
    USING ERRCODE = 'restrict_violation';
END;
$$;

CREATE TRIGGER alias_keys_are_kept
BEFORE UPDATE OR DELETE ON alias_keys
FOR EACH ROW EXECUTE FUNCTION refuse_alias_key_change();

-- Down Migration

DROP TABLE alias_keys;
DROP FUNCTION refuse_alias_key_change();
