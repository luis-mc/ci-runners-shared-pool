-- +goose Up
-- CRSP767: GitHub's run_number of a run, so the console reads "CI #777". Nothing is backfilled: 0 means not known yet.
ALTER TABLE run_meta ADD COLUMN run_number INTEGER NOT NULL DEFAULT 0;

-- +goose Down
ALTER TABLE run_meta DROP COLUMN run_number;
