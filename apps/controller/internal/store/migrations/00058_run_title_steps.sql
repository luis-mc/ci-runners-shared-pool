-- +goose Up
-- LOOK157 (port P5): the run's own words and a job's step progress. Nothing is backfilled: an old row shows the
-- fields empty until a new event or step list carries them.
-- run_meta: GitHub's display_title, the actor's login and the pull request title of a run, one row per run.
CREATE TABLE run_meta (
    repository_id      INTEGER NOT NULL,
    run_id             INTEGER NOT NULL,
    title              TEXT NOT NULL DEFAULT '',
    actor              TEXT NOT NULL DEFAULT '',
    pull_request_title TEXT NOT NULL DEFAULT '',
    updated_at         TEXT NOT NULL DEFAULT '',
    PRIMARY KEY (repository_id, run_id)
) STRICT;

-- job_progress: what the step events of a job say, kept beside the job so a list needs no step rows.
CREATE TABLE job_progress (
    job_id         INTEGER PRIMARY KEY,
    steps_total    INTEGER NOT NULL DEFAULT 0,
    current_number INTEGER NOT NULL DEFAULT 0,
    current_name   TEXT NOT NULL DEFAULT '',
    failed_number  INTEGER NOT NULL DEFAULT 0,
    failed_name    TEXT NOT NULL DEFAULT '',
    failed_seconds INTEGER NOT NULL DEFAULT 0
) STRICT;

-- +goose Down
DROP TABLE job_progress;
DROP TABLE run_meta;
