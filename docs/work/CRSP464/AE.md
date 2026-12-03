# Wave 2: the other 13 layouts match their prototypes (AE)

Read `AC.md` first (the pass bar, the known defects, the steps), then `AD.md` (how wave 6 split the work), then `V.md`, `U.md`, `common.md`, `N.md`, `Q.md`, `R.md`. Public repository: no security detail. No Co-Authored-By or AI attribution. Never touch `.gitleaksignore` or `.gitleaks.toml`. Never mark a pull request ready, never merge. Cloud sandboxes cannot push e2e spec files: put the spec in the pull request body or on the notes branch as `.txt`.

## Why this wave exists

RELEASE-91 fixes Radar, Mission Control and Bulletin. Thirteen more layouts exist in `packages/ui/src/layouts/` and each shows a chrome-only re-skin, not the prototype the owner approved (LOOK76 prototype, head `0b81634b`). The owner (03 Dec) wants all 13 to match the prototype and go to live the same night. Each layout has two agents: part 1 (boards) and part 2 (setup and analytics). Each agent owns a few routes so it can finish. Budget: if you pass about half your context with a route unfinished, push, write the report and stop; never end with unpushed work.

## The layouts, branches and tasks

Every layout branch already exists on origin, cut from `main`: `CRSP<part 1 task>-layout-<name>`.

| Layout | Layout branch | Part 1 (boards) | Part 2 (setup, analytics) |
|---|---|---|---|
| classic | `CRSP560-layout-classic` | CRSP560 | CRSP574 |
| current | `CRSP561-layout-current` | CRSP561 | CRSP575 |
| gates | `CRSP562-layout-gates` | CRSP562 | CRSP576 |
| greenhouse | `CRSP563-layout-greenhouse` | CRSP563 | CRSP577 |
| ledger | `CRSP564-layout-ledger` | CRSP564 | CRSP578 |
| neon | `CRSP565-layout-neon` | CRSP565 | CRSP579 |
| phosphor | `CRSP566-layout-phosphor` | CRSP566 | CRSP580 |
| pixel | `CRSP567-layout-pixel` | CRSP567 | CRSP581 |
| poolmap | `CRSP568-layout-poolmap` | CRSP568 | CRSP582 |
| prompt | `CRSP569-layout-prompt` | CRSP569 | CRSP583 |
| pulse | `CRSP570-layout-pulse` | CRSP570 | CRSP584 |
| sheet | `CRSP571-layout-sheet` | CRSP571 | CRSP585 |
| tree | `CRSP572-layout-tree` | CRSP572 | CRSP586 |

Part 1 routes: overview, pool, jobs, run. Part 2 routes: machines, machine, runner, add-machine, repositories, suggestions, ux (frame only). A route the prototype has no screen for is skipped and named in the report. Work the routes in the order listed.

## Steps

1. Fetch everything (`git fetch origin`). Cut your branch `<your task>-<layout>-<part>` from your layout branch. `git merge origin/CRSP555-integration` (the shared counts fix, PR 674) and `origin/CRSP529-integration` (header count), then `git merge origin/main`. Resolve conflicts keeping both. Open a draft pull request **into your layout branch**.
2. Shots tooling: copy it from `origin/CRSP511-shots` (`docs/work/CRSP464/shots/bulletin/tooling/`: `go.sh`, `cells.sh`, `dump.mts`, `pair.sh`, the Playwright config and the fixture mapping; its `README.md` says how to run it). The prototype is `apps/console-concepts` (port 4180), screens at `/l/<layout>/<screen>?mode=dark`; the console is `apps/controller-console` (port 5190) with the same data on both sides through the e2e mock seam. Capture the **full page** on both sides (no clip at the viewport height), 1300 and 393 px, dark. Push the pairs to the branch `CRSP<your task>-shots` under `docs/work/CRSP464/shots/<layout>/`.
3. For each route, in order: shoot the pair, look at the pair yourself, fix the layout's own files (`packages/ui/src/layouts/<layout>/**`) and shared parts, re-shoot, until at most 0.10 of the 8x8 cells differ at 1300 px and 0.16 at 393 px and a person comparing would say "same". Push after every route.
4. Shared parts and counts: use the shared parts of `@crsp/ui`; the shared `PoolTree` part draws the pool map where the prototype shows one. Counts and state words that differ from the prototype with the same data are defects. Words only from `content.md`. Look and settings (route `ux`) keeps the app version and is exempt from the pixel test. Add a machine keeps the shared wizard; only frame and spacing follow the layout.
5. Keep unit tests, DOM layout at 360, 393 and 1300 px, the no-app-CSS scan and `docs_check.py` green; add the feature spec change note with `docs_fold.py note`.

## Pull request and report

Put a table in the pull request body: route, before and after cell share at both widths, and every remaining difference as FIX or DELIBERATE with a reason. Write the report to `docs/work/<your task>/report.md` on the notes branch `CRSP438-performance-notes`. Final answer: READY or NOT READY, pull request number, head sha, per route PASS or the share, and what remains.

PC-bound: none. Cloud only.
