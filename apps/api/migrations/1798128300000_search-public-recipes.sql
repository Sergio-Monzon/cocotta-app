-- Up Migration

-- The search of public recipes by a word (ADR-0018 § 8). Postgres takes a text apart into words and
-- keeps the root of each one, so «huevo» finds «huevos». The usual Spanish configuration drops the
-- words that it finds empty, and «sin» is one of them: «sin azúcar» would find what has sugar. This
-- dictionary has no such list. `unaccent` goes first, so «pinon» finds «piñón».
CREATE TEXT SEARCH DICTIONARY spanish_roots (TEMPLATE = snowball, LANGUAGE = spanish);
CREATE TEXT SEARCH CONFIGURATION recipe_search (COPY = spanish);
ALTER TEXT SEARCH CONFIGURATION recipe_search
  ALTER MAPPING FOR asciiword, asciihword, hword_asciipart, word, hword, hword_part
  WITH unaccent, spanish_roots;

-- Postgres reads «tortilla/revuelto» as the path of a file and «pan.queso» as a web site, each one a
-- single word: what joins them becomes a space first.
CREATE FUNCTION recipe_words(written text) RETURNS tsvector
LANGUAGE sql IMMUTABLE PARALLEL SAFE
RETURN to_tsvector(
  'recipe_search'::regconfig,
  regexp_replace(written, '[-./_@:~+%&?=#]+', ' ', 'g')
);

-- Each word goes straight to the recipes that have it.
CREATE INDEX recipes_title_words ON recipes USING gin (recipe_words(title))
WHERE published_at IS NOT NULL;
CREATE INDEX recipe_ingredients_words ON recipe_ingredients USING gin (recipe_words(name));

-- Down Migration

DROP INDEX recipe_ingredients_words;
DROP INDEX recipes_title_words;
DROP FUNCTION recipe_words;
DROP TEXT SEARCH CONFIGURATION recipe_search;
DROP TEXT SEARCH DICTIONARY spanish_roots;
