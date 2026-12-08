# CRSP772: console parity after RELEASE-131 (RELEASE-134)

Owner decisions: D423 (re-check the 369 console vs prototype differences on the RELEASE-131 build, then fix the rest), D424 (header one row, no footer: match the prototype), D425 (build the Runner page), D426 (keep the console's Updates page; fix its overlap and double frame). Owner is away: take the option you recommend, note it in the report, continue.

## Base
Branch `CRSP772-parity` from `origin/CRSP744-integration` (RELEASE-131 join). Draft PR to `main`. Push the branch and open the draft PR before any other work.

## Not yours (other agents of this release, same base)
- CRSP763: Doctor Issues tabs, the **machine page tabs**, Analytics extras. Leave those files alone.
- CRSP773: deleting the old Now/History/Setup/run/job screens and their routes.

## The look to match
Branch `LOOK145-review-1207`, `apps/ci-run-prototype/src` (read with `git show origin/LOOK145-review-1207:<path>`), words in `words.ts`. Shared parts from `packages/ui` only (AGENTS.md design-system checklist: no app CSS, no `style=` with layout or colour).

## Work
1. Re-check: run the console (mocked test mode) and the prototype side by side, screen by screen; list each difference in the report (screen, what differs, fixed or left with reason).
2. Header: one row, no footer (D424).
3. Runner page (D425) as in the prototype.
4. Repository and GitHub page tabs as in the prototype.
5. Settings > Updates: no overlap, single frame (D426).
6. Fix the remaining differences from step 1 that are in your files.

## Tests and docs
Unit tests per changed view; e2e specs for the new pages and states (never rename, move or skip a spec). Feature spec + change note `CRSP772` via docs_fold.py. Gate: the Cloud e2e recipe in `docs/work/agent-common.md`, then `branch_gate.py --base-ref origin/CRSP744-integration --no-publish` in the background. Report `docs/work/CRSP772/report.md` on your branch, pushed after every step. Final message first line READY or NOT READY.
