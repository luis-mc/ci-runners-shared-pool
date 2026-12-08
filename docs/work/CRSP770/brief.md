# CRSP770: Pool Repositories, Runs and Jobs pages match the prototype (RELEASE-131, owner 08 Dec 10:16)

Base `origin/CRSP767-screens-parity` (latest; it already ports the prototype's `pagetabs` part and works on the overview's title line). Branch `CRSP770-pool-pages`, draft PR to `CRSP744-integration`. Merge `origin/CRSP767-screens-parity` again before READY. Do not edit the overview, Machines, Runners, Shared services or Pool configuration pages (CRSP767 owns them); if you need a change in a shared part CRSP767 made, make it additive and say so in the report.

Reference: the review build `origin/LOOK145-review-1207`, `apps/ci-run-prototype/src/reporting11.tsx` (Repositories, Runs, Jobs pages) and the parts it imports: `parts.tsx` (`fact`, `freshLive`), `PageHeader`, `HistorySwitch`, `PageControls`, `filterbar.tsx` (`FilterBar`, `useQueryFilters`), `pagetabs.tsx` (`PageTabs`, `usePageTab`), `visual.tsx`/`visuals.ts` (List / Timeline / Radar / Tree / Table), `runstimeline204.tsx`, `runjobs220.tsx`, `words.ts` (`TOP_WORDS`, `TAB_WORDS`). Port each part ONCE into the shared place (packages/ui, or the console's common folder if it needs console data) and use it on all three pages: one component per concept.

Owner's differences (console → prototype), on all three pages:
1. **Title line**: facts RIGHT of the title on the same line (`Repositories  5 runs going · 3 jobs waiting  ● live 07:55:36`; Runs: runs going/waiting; Jobs: `10 running · 3 waiting`), warning facts in the warning colour. Drop the sentence under the title ("7 runs are active across …", "A row opens its jobs on a clock.", "A job opens its own page.") and the separate "● Live. Last change 10:14, from the runner (GitHub confirms …)" line. The breadcrumb `Pool › Repositories` over the title goes (the prototype has none on these top pages).
2. **Live / History** are underlined text tabs (the prototype's HistorySwitch/PageTabs look), not a filled segmented button pair. Jobs also has a third tab `✗ Issues 2` (red, with count) as in the prototype.
3. **View tabs** `List  Timeline  Radar  Tree  Table` as one underlined tab row (Runs and Jobs), not a segmented List/Timeline/Radar plus a second Map/Tree/Table row with Pause; Tree and Table are views of their own. Radar's Pause stays inside the Radar view. No second "Live. Last change …" line under the view tabs.
4. **Filters on the same row as the view tabs** (Runs, Jobs): `Repository [Every repository ▾]  Machine [Every machine ▾]  Runner [Every runner ▾]  N runs`; Jobs adds `State All|Running|Waiting` chips first. No "More filters" button. Repositories: search field, `Status All|Running|Waiting|Idle` chips and `N repositories` on one row.
5. **Table in a titled pane with a count**: `Repositories 9`, `Going now 5`, `Active jobs 13`. Columns as the prototype: Runs = Status, Repository, Run (`<title> · CI #<run number>` link), Branch or PR, Jobs, Running for, Started; Jobs = Status, Job (link), Repository, Run (`CI #2732` link), Machine, Runner, Running for, Started; Repositories = Status, Repository, Active runs, Waiting jobs, Last 10 runs. Sortable headers.
6. Empty state: the prototype's empty table wording inside the pane, not a full-width blue Note bar.
If the API lacks a field (run title, run number, branch/PR, runner per job), add the smallest contract field and say so.

Checks: typecheck, lint, vitest on touched files, the design guards (no app CSS, DOM layout at 360/393/1300 px) for the three routes, e2e only for specs you must update (fix specs, never skip, rename or move them). Content words in content.md. Design-system checklist in the PR body. Screens console vs prototype at 1300 and 393 px in your report.

## Rules
- Toolchain: Node 24, pnpm; Go with GOTOOLCHAIN=go1.27.4.
- First: create the branch, push it, open the draft PR, then work. Report in docs/work/CRSP770/report.md on your branch, push after every step.
- Run `python3 scripts/delivery/branch_gate.py --base-ref origin/CRSP767-screens-parity` before READY.
- Never --no-verify, never bypass hooks, never DELIVERY_FREEZE_OVERRIDE, never touch .gitleaksignore/.gitleaks.toml. No AI attribution, no Co-Authored-By.
- Final message first line READY or NOT READY, then what changed, tests run, and anything left.
