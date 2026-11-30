-- +goose Up
-- CRSP468: the per-user look preferences. The old `theme` column keeps the mode (system, dark or light); four new
-- columns hold the console layout, the theme id, the text size in percent and the graph style. No CHECK on the new
-- columns: the service refuses new unknown values, and a value saved by an older build stays readable.
ALTER TABLE user_preferences ADD COLUMN layout TEXT NOT NULL DEFAULT 'current';
ALTER TABLE user_preferences ADD COLUMN theme_id TEXT NOT NULL DEFAULT 'default';
ALTER TABLE user_preferences ADD COLUMN text_size INTEGER NOT NULL DEFAULT 100;
ALTER TABLE user_preferences ADD COLUMN graphs TEXT NOT NULL DEFAULT 'blocks';

-- +goose Down
ALTER TABLE user_preferences DROP COLUMN graphs;
ALTER TABLE user_preferences DROP COLUMN text_size;
ALTER TABLE user_preferences DROP COLUMN theme_id;
ALTER TABLE user_preferences DROP COLUMN layout;
