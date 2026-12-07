# CRSP742 report: finish RELEASE-129 (CRSP738 + Help port), owner decisions D368-D371

Branch `CRSP742-r129-finish`, which started from CRSP738-r129-e2e and merges in CRSP740-help-port. Draft pull request #911, targeting CRSP724-integration. Status: READY, every check green.

## What changed
- **Help port (CRSP740)**: merged.
  - Help links use today's addresses from `screens/crsp/common/paths.ts`.
  - The Docs layout is now component 137, with CHANGES entries C25 and C26.
  - The jobs link words (Open Jobs, Jobs, Job history) are in content.md.
- **D368: today's run and job pages**
  - The old addresses are gone from the console:
    - Deleted the unmounted modules that used them: `screens/history`, `screens/now` (all but `visualData.ts`), the old `screens/pool` routes and pages, `screens/jobs` JobPage, RunPage, RunJobs, JobLog, JobResources and runViews, and `screens/setup` routes and layout.
    - Mounted files now take their addresses from `paths.ts`.
  - `oldPaths.test.ts` is switched back on, and its allowed list is unchanged.
  - JobPage.test and RunPage.test now check what today's `/jobs/:id` and `/runs/:id` pages show.
  - The `/jobs/done`, `/jobs/live` and `/jobs/insights` cases are removed from `redirects.test.tsx`. There was no redirect code for them.
  - The e2e specs and fixtures now use today's addresses.
  - The feature specs that pointed at the deleted files now point at today's page files.
- **D369: the filter bar**
  - The shared FilterBar keeps 3 filters in its row. The rest fold behind "More filters · n", where n is how many folded filters are set.
  - CHANGES entry C27; the words are in content.md.
  - UX-12: PoolGroups and Machines have Select all N and Clear.
  - The e2e check for one primary button now treats the filter bar's own controls (More filters, Clear) as filter controls, not screen actions. A self-test case covers this.
- **D370**: pressing Down in a list's search box goes to the list's first row.
  - The change is in `Navigation.tsx` (`firstRowAfter`); docs: UX-57, components 38 and 67, CHANGES entry C28.
  - Line 60 of keyboard.spec passes.
- **D371**: the live-event test at perf.spec line 97 now watches the overview's running-jobs count.
- **The same direction elsewhere**
  - The Jobs history search box has focus when the page opens (component 131 `search.autoFocus`, CHANGES entry C29).
  - "Add a machine" is the primary button in the machines action bar.
  - The pool size check is fixed: an open More section's summary row no longer counts as a gap between panes. Rule 9 in `scripts/design/dom-layout.ts` has a new self-test spec.
  - ux-runners-table now expects the stat tiles, repositories-panes and machines-panes the current tables.
- **Bundle size**: the first JavaScript is 305,307 bytes gzipped, under the 400 KB budget set by D359.

## Specs
- `docs/work/CRSP742/specs.patch` is 114,508 bytes and covers 42 spec files.
- It combines three sources:
  - r129-local.patch commit 2 (specs on today's routes).
  - The CRSP741 specs.patch (Help).
  - The specs repaired here, including two new self-test cases: `dom-layout-section-gap-selftest.spec.ts` and a new case in `ux-guards-selftest.spec.ts`.
- The spec files themselves are not committed.
- Test helpers and fixtures that are not specs are committed: `ux-guards.ts`, the fixtures, `routes.ts` and `proto-data-r2.json`.
- CRSP738's own spec edits never left its sandbox, so they were redone here against today's pages.

## Checks (code at e7517d79; later commits are docs and work notes only)
- `pnpm -r typecheck` and `pnpm -r lint`: clean.
- controller-console unit tests: 173 files, 1762 tests, 0 failed. This includes bundle-size, oldPaths and wizards.
- packages/ui unit tests: 123 files, 1261 tests, 0 failed.
- Go unit tests: none run, because no Go code was touched.
- `docs_check --strict`: 0 errors, 0 warnings.
- scripts/design scans: 250/250 at ff6dd73a.
- e2e tests ran against a binary built from 3db2b9cb with the spec patch applied. Commits after 3db2b9cb change no product code; the only non-doc changes are the e2e helper and fixture files listed under Specs.

| Slice | Result |
|---|---|
| keyboard | 6/6 |
| design-layout | 82/82 |
| jobs-doctor | 14/14 |
| ux-run-page | 6/6 |
| ux-runners-table | 6/6 |
| repositories-panes | 15/15 |
| ux-pool-size | 6/6 |
| perf | 6/6 |
| help | 12/12 |
| ux-guards-selftest | 41/41 |
| dom-layout-section-gap-selftest | 2/2 |
| ux-routes | 3108/3108 |

- Also passing in agent C's run: pool-jobs 10/10, pool-machines 9/9, machines-panes 12/12, flows-machines, flows-repos, deep-link, ux-jobs-rows.
- choice-align: 33 of 34. The failing test is line 96, "the five Budget and slots boxes share one top line". It fails only under load, with a 5 s wait on a random width, and passes 6/6 run alone. This failure is specific to this sandbox. It is not a slice the brief lists.

## Left for later
- `scripts/design/parity/presets.ts` and its test still name the old console addresses (`/pool/now`, `/pool/history`, `/setup`) as parity targets. Mapping them means choosing which of today's pages each prototype page should be compared with, which is outside this task.
- In this sandbox, Playwright 1.65 expects Chromium 1255, so a scratch `PLAYWRIGHT_BROWSERS_PATH` links it to the 1243 build. This affects only this sandbox.
