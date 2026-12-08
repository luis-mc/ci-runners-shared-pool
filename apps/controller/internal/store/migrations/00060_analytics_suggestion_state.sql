-- +goose Up
-- CRSP752: the state of an Analytics suggestion. A suggestion with no row is open. applied is final; hidden stays
-- until hidden_until (7 days after the hide), then the suggestion is open again. Times are UTC text.
CREATE TABLE analytics_suggestion_state (
    suggestion_id TEXT PRIMARY KEY,
    state         TEXT NOT NULL CHECK (state IN ('applied', 'hidden')),
    hidden_until  TEXT NOT NULL DEFAULT '',
    applied_at    TEXT NOT NULL DEFAULT '',
    updated_at    TEXT NOT NULL DEFAULT ''
) STRICT;

-- +goose Down
DROP TABLE analytics_suggestion_state;
