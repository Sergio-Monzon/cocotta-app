-- Up Migration

-- Keeps `updated_at` right without trusting every UPDATE to set it. Any table with that column can
-- use it.
CREATE FUNCTION set_updated_at() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

-- One row per account of Cocotta. The email and the password live in Identity Platform, not here
-- (ADR-0003, ADR-0011). The domain checks every rule and says which one failed; the checks below
-- only stop a value that no rule allows, whatever writes it.
CREATE TABLE accounts (
  -- The uid that the API generates at sign-up, and that Identity Platform reuses (ADR-0011). Text,
  -- not uuid: the guard looks up the uid of any valid token, also one made by hand in the console,
  -- and that lookup must find nothing rather than fail.
  id text PRIMARY KEY,
  -- The stored form, the one shown after its «@» (ADR-0013 § 1).
  alias text NOT NULL,
  -- The key of the alias, in `alias_keys`. Changing the alias points here to a new key and leaves
  -- the old one there, retired (ADR-0013 § 6).
  alias_key text COLLATE "C" NOT NULL,
  -- The last change of alias. The sign-up counts as one (D-ALIASFIRST), so it has no default: the
  -- API writes it from its clock, the same one that checks the 30 days (D-ALIASFREQ).
  alias_changed_at timestamptz NOT NULL,
  -- An IANA name, such as Europe/Madrid. The domain checks it (D-TZ, T4).
  time_zone text NOT NULL,
  -- A change of zone counts from the next day (D-TZ): until the local day `..._starts_on`, in the
  -- current zone, «today» is still that of `time_zone`. A day, not an instant: G2 shows it as a date
  -- (`ajustes.zona.pendiente`).
  pending_time_zone text,
  pending_time_zone_starts_on date,
  -- The answer of 17a, the values of `onboarding.opcion` (D-ONBOARDING, G2 § 4). None until the
  -- person answers, and the web asks again while there is none.
  onboarding_answer text,
  -- The choices of ACC-1, in the shape v1 of ADR-0010, as the device stores them. None until the
  -- first sign-in, when the account takes those of the device (D-ACCSYNC). One value, because the
  -- web saves all of them at once and the last save wins.
  accessibility_preferences jsonb,
  -- Only for the account of the README, which nobody can delete (D-DELETE, T9).
  deletion_protected boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),

  -- `createUser` of Identity Platform takes a uid of 1 to 128 characters.
  CONSTRAINT accounts_id_length CHECK (char_length(id) BETWEEN 1 AND 128),
  -- From 3 to 24 of the 39 characters of PO-21.2, in NFC, with no dot at either end and no two in a
  -- row (D-ALIASLEN). An «ñ» written as «n» and a combining tilde does not fit.
  CONSTRAINT accounts_alias_form CHECK (
    alias ~ '^[a-z0-9_.ñ]{3,24}$' AND alias !~ '(^\.|\.\.|\.$)'
  ),
  -- The key already makes two equal aliases collide. This also stops two accounts showing the same
  -- alias with keys of different versions of Unicode (ADR-0013, «Consecuencias»).
  CONSTRAINT accounts_alias_unique UNIQUE (alias),
  CONSTRAINT accounts_alias_key_unique UNIQUE (alias_key),
  -- Deleting the account never reaches the key: nothing cascades from here to `alias_keys`.
  CONSTRAINT accounts_alias_key_fkey FOREIGN KEY (alias_key) REFERENCES alias_keys (key)
    ON UPDATE RESTRICT ON DELETE RESTRICT,
  CONSTRAINT accounts_time_zone_not_empty CHECK (time_zone <> ''),
  CONSTRAINT accounts_pending_time_zone_complete CHECK (
    (pending_time_zone IS NULL) = (pending_time_zone_starts_on IS NULL)
  ),
  CONSTRAINT accounts_pending_time_zone_differs CHECK (pending_time_zone <> time_zone),
  CONSTRAINT accounts_onboarding_answer_known CHECK (onboarding_answer IN ('gusto', 'diario')),
  -- Exactly the five fields of v1, each with one of its choices. A check passes when it is true or
  -- unknown, so each test below is false, never unknown, for an object that does not fit.
  CONSTRAINT accounts_accessibility_preferences_v1 CHECK (
    jsonb_typeof(accessibility_preferences) = 'object'
    AND accessibility_preferences ?& ARRAY['v', 'theme', 'contrast', 'motion', 'textScale']
    AND accessibility_preferences - ARRAY['v', 'theme', 'contrast', 'motion', 'textScale'] = '{}'
    AND accessibility_preferences -> 'v' = '1'
    AND accessibility_preferences -> 'theme' IN ('"system"', '"light"', '"dark"')
    AND accessibility_preferences -> 'contrast' IN ('"system"', '"normal"', '"more"')
    AND accessibility_preferences -> 'motion' IN ('"system"', '"full"', '"reduce"')
    AND accessibility_preferences -> 'textScale' IN ('1', '1.25', '1.5', '1.75', '2')
  )
);

CREATE TRIGGER accounts_updated_at
BEFORE UPDATE ON accounts
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- `DELETE /me` answers 403 for the README account before it gets here (D-DELETE, T13). This stops
-- any other query, also a mistake in the code.
CREATE FUNCTION refuse_protected_account_deletion() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'this account is protected from deletion (D-DELETE)'
    USING ERRCODE = 'restrict_violation';
END;
$$;

CREATE TRIGGER accounts_protected_from_deletion
BEFORE DELETE ON accounts
FOR EACH ROW WHEN (OLD.deletion_protected)
EXECUTE FUNCTION refuse_protected_account_deletion();

-- Down Migration

DROP TABLE accounts;
DROP FUNCTION refuse_protected_account_deletion();
DROP FUNCTION set_updated_at();
