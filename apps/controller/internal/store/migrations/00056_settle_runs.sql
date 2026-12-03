-- +goose Up
-- CRSP521: nothing wrote the conclusion or the end of a run, so every finished run read as running with no result.
-- Settle the runs stored so far the way the store does for a new job: a run whose jobs are all done gets a conclusion
-- (failure, else cancelled, else skipped when all were skipped, else success), its start and its end.
UPDATE runs SET
    conclusion = (SELECT CASE
        WHEN sum(j.result IN ('failure', 'timed_out', 'lost')) > 0 THEN 'failure'
        WHEN sum(j.result = 'cancelled') > 0 THEN 'cancelled'
        WHEN sum(j.result = 'skipped') = count(*) THEN 'skipped'
        ELSE 'success' END
        FROM jobs j WHERE j.repository_id = runs.repository_id AND j.run_id = runs.run_id AND j.run_attempt = runs.run_attempt),
    completed_at = (SELECT COALESCE(max(j.completed_at), '') FROM jobs j
        WHERE j.repository_id = runs.repository_id AND j.run_id = runs.run_id AND j.run_attempt = runs.run_attempt),
    started_at = CASE WHEN started_at = '' THEN COALESCE((SELECT min(NULLIF(j.started_at, '')) FROM jobs j
        WHERE j.repository_id = runs.repository_id AND j.run_id = runs.run_id AND j.run_attempt = runs.run_attempt), '')
        ELSE started_at END
WHERE conclusion = ''
  AND EXISTS (SELECT 1 FROM jobs j WHERE j.repository_id = runs.repository_id AND j.run_id = runs.run_id
        AND j.run_attempt = runs.run_attempt)
  AND NOT EXISTS (SELECT 1 FROM jobs j WHERE j.repository_id = runs.repository_id AND j.run_id = runs.run_id
        AND j.run_attempt = runs.run_attempt AND j.state <> 'done');

-- +goose Down
-- The conclusions are data, not structure: nothing to undo.
SELECT 1;
