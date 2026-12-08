# CRSP745 report: port Doctor (RELEASE-131)

Status: NOT READY. Setup done, branch and draft PR open, no console code ported yet. This run ended after reading both sides.

## Done
- Setup: Node 24, gitleaks 8.30.1, golangci-lint 2.15.0, pnpm install, docs scripts. The pre-push hook builds the docs index from the dev-standards pin in `.github/workflows/dev-standards.yml` (db9a623), not 7f582c8 from agent-common.md; build with that pin or the push is refused.
- Branch `CRSP745-port-doctor` from `origin/CRSP744-integration`, pushed.

## Read
Prototype: `apps/ci-run-prototype/src/doctor214.tsx` (1278 lines; route `/doctor`, `main.tsx:326`), with `checks.ts`, `store.ts`, `places.ts`, `setup8.tsx` (`troubleOf`), `ready6.tsx` (Get this machine ready wizard), `help214.tsx`, `words.ts` (`DOCTOR_WORDS`, `TOP_WORDS`).
Console: `apps/controller-console/src/screens/doctor/` (Doctor.tsx, FixIt.tsx, Leftovers.tsx, DoctorChecks.tsx, ManualFold.tsx, fixClient.ts; real API `/api/v1/doctor/findings|runs|fixes`).
Every shared part the prototype Doctor imports exists in `packages/ui` (ActionBar, CodeBlock, Dialog, Disclosure, FactGrid, MoreSection, Steps, Table with `fold="lines"`/`detail.rowOpen`/`action`). The prototype's `packages/ui` has diverged a lot (316 files); check each part's props before use.

## What the port needs (prototype to console)
1. Page: PageHeader with facts (to fix, pass) and live line; "To fix" Pane with one `ProblemTable` (status glyph, object as link + short what, Fix button on the row, row expand with Why / What the fix does / What crsp saw / Target / Needs admin / Help / Cause, command, "I'll do it myself" Disclosure with OS tabs, "Check again"); Dialog confirm for removal fixes; Fix all in ActionBar (shown when 2+ safe fixes or one busy); Passing checks pane with one folded table per group and Run again; More section (last check, webhook address and mode); suggestions line; no-run state; viewer state (disabled with reason).
2. `ProblemTable` becomes one shared part (packages/ui or one console common module) used by Doctor and the machine, runner, repository and Machines pages ("Needs you" pane, `#problem-<id>` scroll, cause link on a repository).
3. Leftovers pane: three columns by machine, per-item status, bar, result line, Remove/Cancel.
4. Get this machine ready wizard from the Docker problem.
5. Links from other pages to `/doctor#problem-<id>`; console addresses in `screens/crsp/common/paths.ts`.
6. Words into design-system next-version `content.md` with CHANGES entries; feature spec `docs/features/` update and `docs_fold.py note`; e2e specs into `docs/work/CRSP745/specs.patch`.

## Gaps and owner questions (found so far)
- The prototype shows demo-only problems (webhook late, mac queue, CPU cap, repository permission, GitHub-only and crsp-only runners, runner service). Which of these the API's doctor findings already carry is not checked yet; any without a finding or fix endpoint needs a Go field or an honest empty state.
- The prototype's per-fix `does`, `info.target`, `info.command`, `admin` fields: the API finding model may lack them (check `apps/controller/internal/api` doctor findings).

## Parity list
Not started (needs the prototype running on port 5290 and the console side by side).
