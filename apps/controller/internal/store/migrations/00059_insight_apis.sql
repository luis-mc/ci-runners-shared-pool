-- +goose Up
-- CRSP728: the console's insight APIs.
-- The strip of a repository's last runs reads its newest finished runs by repository.
CREATE INDEX runs_repo_created ON runs (repository_id, created_at DESC);
-- The runs list narrows by workflow name and by actor.
CREATE INDEX runs_workflow_name ON runs (workflow_name COLLATE NOCASE);
CREATE INDEX run_meta_actor ON run_meta (actor COLLATE NOCASE);

-- job_usage: the facts crsp records about a job while it starts and ends. Nothing is backfilled: a job from before
-- this table has no row and its facts read as unknown (NULL), never as 0.
CREATE TABLE job_usage (
    job_id             INTEGER PRIMARY KEY,
    -- Machine load when the job took its slot, in percent of the machine, with the time it was read.
    load_cpu_pct       REAL,
    load_memory_pct    REAL,
    load_at            TEXT NOT NULL DEFAULT '',
    -- Bytes the job wrote to disk, as the agent counted them in its last batch.
    disk_written_bytes INTEGER,
    updated_at         TEXT NOT NULL DEFAULT ''
) STRICT;

-- +goose Down
DROP TABLE job_usage;
DROP INDEX run_meta_actor;
DROP INDEX runs_workflow_name;
DROP INDEX runs_repo_created;
