-- What a seed must not do: every run adds another row.
CREATE TABLE IF NOT EXISTS fixture_notes (body text);
INSERT INTO fixture_notes (body) VALUES ('duplicated on each run');
