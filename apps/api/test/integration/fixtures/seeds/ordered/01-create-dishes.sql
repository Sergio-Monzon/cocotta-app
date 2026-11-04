-- Two statements in one file: the runner has to send them together.
CREATE TABLE IF NOT EXISTS fixture_dishes (name text PRIMARY KEY);
INSERT INTO fixture_dishes (name) VALUES ('tortilla') ON CONFLICT DO NOTHING;
