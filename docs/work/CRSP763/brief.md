# CRSP763: Doctor and Analytics UI for the extras (RELEASE-134)

Owner decisions: D409 (all three Doctor data gaps now), D410 (Doctor layout: all four match the prototype), D405 (Analytics: re-run data on Run failures AND hourly stats for 24 h), D404 (Move to the pool: a later task, not here). Owner is away: "do not block agents"; where a choice is open take the option you recommend, note it in the report, continue.

## Base
Branch `CRSP763-extras-ui` from `origin/CRSP744-integration` (RELEASE-131 join: the ported Doctor and Analytics areas live there). Then `git merge origin/CRSP760-doctor-data origin/CRSP761-analytics-data` (the API halves; use their branch names from `git ls-remote --heads origin 'CRSP76[01]-*'`). Draft PR to `main`. Push the branch and open the draft PR before any other work.

## The look to match
The prototype review build, branch `LOOK145-review-1207`, folder `apps/ci-run-prototype/src`: `doctor214.tsx` (Doctor), `analytics215.tsx` + `analyticsdata.ts` (Analytics), `machine7.tsx` (machine page tabs), `words.ts` (every word the user sees). Read them with `git show origin/LOOK145-review-1207:<path>`. Match their structure and words, built only from the shared parts in `packages/ui` (no app CSS, no `style=` with layout or colour; AGENTS.md design-system checklist).

## Work (D410 + D409, Doctor)
1. Doctor Issues tabs as in the prototype.
2. Machine page tabs as in the prototype.
3. The get-ready wizard inside Doctor (shared wizard part; all wizard states of the AGENTS.md checklist).
4. Hide leftovers once done.
5. Each finding shows the "crsp saw" line (CRSP760 `observed` + short `what` fields) and "Caused by" rows that link to the affected repositories; show the 3 new checks.

## Work (D405 + D404, Analytics)
6. Run failures: show "passed on re-run" data (CRSP761).
7. Hourly stats chart for the last 24 h (CRSP761), shared chart part.
8. "Move to the pool" is NOT in this task: D404 makes its endpoint a separate task after RELEASE-131, and CRSP761 did not build it. Keep the prototype's button out (or disabled with its reason, as the prototype words allow); note it in the report.

## Tests and docs
Unit tests for each new view; e2e specs for the new screens and states (commit as spec files; never rename, move or skip a spec). Feature spec update + change note `CRSP763` via docs_fold.py. Before push: the Cloud e2e gate recipe in `docs/work/agent-common.md` (including its last paragraph: build bin/crsp, golangci-lint v2.15.0 first on PATH), `branch_gate.py --base-ref origin/CRSP744-integration --no-publish`, run in the background. Report in `docs/work/CRSP763/report.md` on your branch, pushed after every step. Final message first line READY or NOT READY.
