-- Fails unless 01-create-dishes.sql ran first.
INSERT INTO fixture_dishes (name) VALUES ('gazpacho') ON CONFLICT DO NOTHING;
