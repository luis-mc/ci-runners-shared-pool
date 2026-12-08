# CRSP770 report: Pool Repositories, Runs and Jobs pages match the prototype

Status: done for review, NOT READY (owner decisions below). Branch CRSP770-pool-pages from origin/CRSP767-screens-parity, draft PR #930 to CRSP744-integration.

## Steps
- [x] Branch created, pushed, draft PR opened.
- [x] Survey console pages and prototype parts (`reporting11.tsx` on LOOK145-review-1207).
- [x] Port shared parts, rework the three pages.
- [x] Checks: typecheck, lint, vitest, design guards, e2e specs touched.
- [x] Screens 1300 / 393 px (`screens/`: `console-*` and `proto-*`).
- [x] Merge origin/CRSP767-screens-parity (3911e399), branch gate PASS on bf5f572e.
- [x] 17:30 UTC: merged CRSP767 again (4fb2ebd9: RunRows deleted on my side, CHANGES entry renumbered C38 after CRSP767's C32 to C37, my e2e spec scoping kept); branch gate PASS on 32b806b8.

## What changed
- Title line: page name, facts (Repositories: runs going, jobs waiting; Runs: going, waiting, failed; Jobs: running, waiting, stuck), live mark. No lead sentence, no "Live. Last change" line, no breadcrumb (`useNoCrumbs`).
- Live / History underlined tabs (`HistorySwitch` uses `PageTabs`). Jobs adds `Issues N` (`/jobs/issues`, problem tone when N > 0): Stuck jobs and Failed in the last hour, a link to every failed job.
- One view row: List, Timeline, then the layout visual's views (Radar, Tree, Table under the Radar visual; the console's current visual is Steps, so it shows Steps). Radar's Pause stays inside the Radar map.
- Filters in the same row as the view tabs: Runs and Jobs have Repository, Machine, Runner and the count; Jobs puts the State chips first. Nothing folds behind More filters on a wide screen. Repositories: search, Status chips and count in one row.
- Tables in titled panes with counts (Going now, Finished runs, Active jobs, Finished jobs, Stuck jobs, Failed in the last hour). Columns follow the prototype; headers sort; rows open the run or job.
- Empty wording inside the pane (`Empty`), never a blue Note.
- No contract field added: title, number, workflow, ref and runner already exist. The Machine and Runner filters on Runs live go through the live jobs, on the client.

## Shared parts changed (additive)
- `FilterBar`: new `fold?: boolean` prop (default true, the old behaviour).
- `layouts/visuals.ts`: `VisualProps.view?`, `LayoutVisual.views?`; Radar lists Radar, Tree and Table.
- `layouts/radar/visual.tsx`, `Workspace.tsx`: the page-picked view; Pause kept in the fixed map view.
- Live mark name: I had a fix; CRSP767 shipped its own (`aria-label` that starts with the visible text). I took CRSP767's version in the merge.

## Tests run
- `tsc --noEmit` for controller-console and packages/ui: pass.
- vitest: controller-console src/screens/crsp, header, redirects (125 pass); packages/ui PageTop222 and FilterBar (10 pass).
- e2e (touched specs pool-jobs, jobs-doctor, ux-jobs-rows): pass. Branch gate `--base-ref origin/CRSP767-screens-parity`: PASS (setup, secret-scan, change-notes, guards, lint, typecheck, lint-windows, lint-web, unit, e2e). Publishing the gate result to the remote got HTTP 403 from the sandbox proxy, but the branch push with hooks worked.

## Left / owner questions
- Runs History has no Machine or Runner filter, because the API cannot filter finished runs by them. It needs a small API field if wanted.
- ux-routes after the second merge: the "no primary button" breach is gone from the Pool pages (CRSP767 brought D427: the live mark is a status). Two classes are left on /repositories, /runs and /jobs: the compact view tabs are 32 px tall, and the phone card links are 16 px tall. CRSP767's /pool/machines and /pool/runners show the same card-link breach. These come from shared parts. I did not change any guard, and the owner decides.
- PR #930 conflicts with CRSP744-integration only through CRSP767: its branch hits the same five conflicts (hooks.ts, Shell.tsx, radar/Frame.tsx, generated docs). CRSP767 joins first, then I merge it again.
- Chip `All` contrast is 4.47 in light mode (the shared Chip; also on base /pool/repositories).
- The ux-table-cells long-value failures on Queue analysis and Runners already fail on base, and those pages are not mine.
- The header, Notes and colours in the screens are CRSP767's shell, not part of this task.
