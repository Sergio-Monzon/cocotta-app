-- Up Migration

-- The sign-up codes (D-INVITE, D-INVITECODE and D-CODEATTEMPTS; ADR-0011). Only what their rules
-- need: neither the email of the person invited nor the account that the code created (P-50).
CREATE TABLE invitations (
  -- The SHA-256 of the code, never the code: a copy of the database cannot sign anyone up. Each code
  -- is random, so its hash is unique and is the key of its row.
  code_hash bytea PRIMARY KEY,
  -- Both instants come from one reading of the clock of whoever creates the code (T9), so neither
  -- has a default: one from the database and one from the API could miss the 14 days by a moment.
  created_at timestamptz NOT NULL,
  -- The first instant at which the code no longer works.
  expires_at timestamptz NOT NULL,
  used_at timestamptz,
  -- The sign-ups that failed only because the email already had an account. The third one spends
  -- the code. Nothing else counts: neither a taken alias, nor a short password, nor an error of
  -- Identity Platform (D-CODEATTEMPTS). The API adds one outside the transaction that it rolls back.
  taken_email_attempts smallint NOT NULL DEFAULT 0,

  CONSTRAINT invitations_code_hash_sha256 CHECK (octet_length(code_hash) = 32),
  -- 14 days of 24 hours at most (D-INVITECODE). In hours, because adding days to an instant depends
  -- on the time zone of the session around a change to or from summer time, and hours do not.
  CONSTRAINT invitations_expiry CHECK (
    expires_at > created_at AND expires_at <= created_at + interval '336 hours'
  ),
  -- Used once, while it worked (D-INVITECODE).
  CONSTRAINT invitations_used_in_time CHECK (used_at >= created_at AND used_at < expires_at),
  CONSTRAINT invitations_taken_email_attempts_range CHECK (taken_email_attempts BETWEEN 0 AND 3),
  -- A code that three of those sign-ups spent is never used (D-CODEATTEMPTS).
  CONSTRAINT invitations_spent_not_used CHECK (used_at IS NULL OR taken_email_attempts < 3)
);

-- Down Migration

DROP TABLE invitations;
