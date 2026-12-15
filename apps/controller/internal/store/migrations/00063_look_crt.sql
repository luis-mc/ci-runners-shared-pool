-- +goose Up
-- LOOK359: the CRT layer is the third axis of a look (off, subtle or full). An empty value means "not saved": a look saved
-- before this change keeps its layout and scheme and reads its layout's default CRT. No CHECK: the service refuses new
-- unknown values, and a value saved by an older build stays readable.
ALTER TABLE user_preferences ADD COLUMN crt TEXT NOT NULL DEFAULT '';

-- +goose Down
ALTER TABLE user_preferences DROP COLUMN crt;
