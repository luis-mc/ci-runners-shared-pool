-- +goose Up
-- OPS125 (D734): the pool keeps no warm runners; every job waits for its own runner. assign_warm held the one ready
-- runner per busy label set. IF EXISTS keeps the drop safe on a database that never made the table.
DROP TABLE IF EXISTS assign_warm;

-- +goose Down
CREATE TABLE IF NOT EXISTS assign_warm (
    id             TEXT PRIMARY KEY,
    machine_id     TEXT NOT NULL,
    label_key      TEXT NOT NULL,
    repository     TEXT NOT NULL,
    os             TEXT NOT NULL,
    labels         TEXT NOT NULL DEFAULT '[]',
    runner_name    TEXT NOT NULL,
    runner_record  TEXT NOT NULL DEFAULT '',
    github_runner  INTEGER NOT NULL DEFAULT 0,
    cpus           INTEGER NOT NULL DEFAULT 1 CHECK (cpus >= 1),
    mem_gib        INTEGER NOT NULL DEFAULT 1 CHECK (mem_gib >= 1),
    started_at     TEXT NOT NULL
) STRICT;

CREATE INDEX IF NOT EXISTS assign_warm_set ON assign_warm (label_key);
