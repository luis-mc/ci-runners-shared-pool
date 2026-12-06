# LOOK157 report (port plan P5: runs and jobs data, History search)

Status: started. Branch LOOK157-runs-data off origin/main (7f82ba24).

## Plan
1. Store: migration for run_title, actor, pull_request_title, step fields.
2. Ingest: webhook workflow_job/workflow_run fields, step events.
3. API: Job and RunItem fields, LiveEvent source, wait reasons, q/label, by=result|day, annotations, artifacts.
4. Tests, docs, remove stubs_p5.go.
