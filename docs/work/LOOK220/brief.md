# LOOK220 brief: Jobs and Runs grouped by run (D361)

Branch `LOOK220-grouped-lists`, task LOOK220.

## Owner (07 Dec)
Today, on a phone, each job row has 5 green links (job, machine, runner, repository, run title), repeats "running" on every row and repeats the same run title for every job of that run. Owner chose: group jobs under their run "for both desktop and mobile views; on mobile use more compact design with max 2 lines; also put the Repository name on its own column and not on the Run column".

## Work
1. Jobs list (`/jobs` Live and History, and every other list of jobs, e.g. a machine's or a repository's jobs): group jobs under their run. Run header row: state mark, Repository (its own column), Run (title + workflow #n, without the repository), job count, the run's time. Under it, one row per job: state mark, job name, machine, runner, time. Desktop: a real table with Repository and Run as separate columns in the header row and the job rows indented under it, groups collapsible, all open by default for live jobs.
2. Runs list (`/runs` Live and History): Repository gets its own column, not inside the Run column; same row style; a run row can open to show its jobs in the same grouped part (one component).
3. Phone (<= 699 px): max 2 lines per row. Run header: line 1 = mark + repository + run title (one line, ellipsis), line 2 = workflow #n · n jobs · time. Job row: line 1 = mark + job name + time at the right; line 2 = machine · runner, muted. Nothing else.
4. Clarity: the whole row is the tap target (opens the job or the run); at most ONE link per row; the other facts are plain muted text; green only for state, names in normal text colour; no state word when the list shows one state (mark only, word kept for screen readers); sort newest start first; separators " · " only between facts on the same line.
5. Build it as ONE shared grouped-rows part in `packages/ui` (e.g. a `group` option of the shared Table or a `GroupedTable` built on it), used by Jobs and Runs and every list of jobs; remove page-local row code it replaces. Keep accessible names (rows have a label like "web e2e (shard 1 of 12), running, 2 min 57 s, on GameRoomPC pool-5").

## Owner, also (07 Dec)
- "all changes must apply to the Pool pages that use same UI shared components": every page that uses the shared part you change gets the change (Pool > CRSP overview, Repositories, Runs, Jobs, Machines, Runners and their detail pages' lists, Doctor, Analytics). Do it in the shared part, then check each of those pages at 360/393/1300 and list them in the report.
- "list of Runs works better than Jobs in mobile view": the current phone Runs row is the model: line 1 = state mark + title · workflow #n (the one link) + time at the right; line 2 = repository · trigger (PR #n / push to main) · start time, muted. Keep that shape for run header rows, and give job rows the same 2-line shape (line 1 = mark + job name + time; line 2 = machine · runner). Improve it only where the brief asks (repository not a link, no state word when one state, newest first).

## Not yours
LOOK221 changes the shared filter bar (filters collapsible on phones). Do not edit the FilterBar part or filter rows.

## Step zero (~10 min)
`git fetch origin CRSP590-work-notes LOOK145-prototype-review LOOK219-mobile-lists-menu && git show origin/CRSP590-work-notes:docs/work/agent-common.md`; do its Setup line (Node 24, hooksPath, pnpm install, gitleaks into ~/bin, ~/bin first on PATH). `git checkout -b LOOK220-grouped-lists origin/LOOK219-mobile-lists-menu`. Push the branch and open a draft PR to `LOOK145-prototype-review` first, with `docs/work/LOOK220/report.md` as a start note; push after every step. Another agent works in parallel on a different part (see "Not yours"); do not touch its files.

## Rules
Review prototype only (D328), `apps/ci-run-prototype` plus the shared parts named here. Shared parts only, no hand-made table/button/tab row, no `style=` with layout or colour, no page CSS; one component per concept. New words in `words.ts` and `docs/design-system/next-version/content.md`; component changes in next-version `components.md` with a `CHANGES` entry (append your own entry; the orchestrator merges both agents). Never `--no-verify`, never bypass hooks, never `DELIVERY_FREEZE_OVERRIDE`, never touch `.gitleaksignore`/`.gitleaks.toml`, never add to a known list. No AI attribution. Regenerate docs only with the luismc-docs version CI pins. Never name third-party runner services.

## Checks before READY
Prototype typecheck; `packages/ui` tests for parts you changed; `scripts/design` tests; headless at 360, 393 and 1300 px on the routes you touched: no console errors, no sideways scroll, no overlapping elements. Screenshots into `docs/work/LOOK220/`. Push; CI, dev-standards and website green on your head = READY. Final message first line READY or NOT READY, then head sha, PR number, routes to review, what changed.
