-- Up Migration

-- Recipe search: `unaccent` makes "pinon" find "piñón", and `pg_trgm` adds `similarity` for typos.
-- Both are "trusted" extensions, so the owner of a database can create them without being a
-- superuser, which is what a managed Postgres allows.
--
-- No `IF NOT EXISTS`: the down migration drops them, so it must only ever drop what this one created.
CREATE EXTENSION pg_trgm;
CREATE EXTENSION unaccent;

-- Down Migration

DROP EXTENSION unaccent;
DROP EXTENSION pg_trgm;
