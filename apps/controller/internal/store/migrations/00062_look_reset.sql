-- +goose Up
-- LOOK259 / D461: Themes as CSS (D442) give every layout every view; a look saved before it resets once to the
-- default Theme (Terminal + default colours). Mode, text size and graphs are kept.
UPDATE user_preferences SET layout = 'current', theme_id = 'default';

-- +goose Down
SELECT 1; -- the old choices are not kept; nothing to restore
