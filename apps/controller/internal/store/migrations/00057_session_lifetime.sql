-- +goose Up
-- CRSP449 (D163, replaces D39): a console session ends after an idle time or a maximum age from sign-in, whichever
-- comes first. active_at is the last time the person used the console; background polling and live updates do not
-- move it (last_seen_at still does, for information). A session made before this update keeps its creation time as
-- the start of its maximum age; one whose creation time cannot be read counts from this update.
ALTER TABLE sessions ADD COLUMN active_at TEXT NOT NULL DEFAULT '';
UPDATE sessions SET active_at = last_seen_at;
UPDATE sessions SET created_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
WHERE created_at = '' OR julianday(created_at) IS NULL;
UPDATE sessions SET active_at = created_at WHERE active_at = '' OR julianday(active_at) IS NULL;

-- +goose Down
ALTER TABLE sessions DROP COLUMN active_at;
