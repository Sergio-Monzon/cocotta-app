-- Up Migration

-- Each photo that an account stored, for its quota of 30 in a day (D-RATELIMIT, ADR-0017). Only the
-- account and the instant: what the photo was is not kept. Each new row takes out those of the account
-- that are more than a day old, so the table stays small.
CREATE TABLE photo_uploads (
  account_id text NOT NULL,
  uploaded_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT photo_uploads_account FOREIGN KEY (account_id) REFERENCES accounts (id)
    ON DELETE CASCADE
);

CREATE INDEX photo_uploads_by_account ON photo_uploads (account_id, uploaded_at);

-- Down Migration

DROP TABLE photo_uploads;
