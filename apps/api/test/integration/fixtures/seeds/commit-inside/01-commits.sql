-- Commits the runner's transaction, so this table would stay even though the next file fails.
CREATE TABLE fixture_committed (id integer);
INSERT INTO fixture_committed (id) VALUES (1);
COMMIT;
