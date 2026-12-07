# CRSP737 report (NOT READY, work in progress)

## State
- Branch CRSP737-r129-e2e from origin/CRSP724-integration. Orchestrator commit 2 (37 specs on the new routes) applied clean. Commit 1 did not apply (its base, the `it.fails` Elsewhere test, is not on the integration branch); its `hooks.ts` filter was applied by hand and the Elsewhere unit test now opens `/jobs`.
- Linux run needs chromium-1255 (the repo's Playwright); download is blocked in this sandbox, so `/opt/pw-browsers/*-1255` are symlinks to the installed 1243 build (Chromium 158 instead of 159). Evidence for the Windows/Linux difference is not yet separated from this.
- Full run on Linux with the Table fix: **4157 passed, 272 failed, 1 skipped** (41.7 min). The first run, before the browser symlink, had every test fail in milliseconds (no browser).

## Fix made (class a)
| Spec | Class | Fix |
| --- | --- | --- |
| a11y.spec.ts:57 aria-conditional-attr (was 19 on Windows) | a, product | shared `Table`: with `detail.rowOpen` the table is `role=treegrid`, rows carry `aria-level` 1, the opened detail row 2. One place, no page change. a11y.spec.ts:57 now fails 6 times, see below. |
| useLiveJobs | a, product | `runner_origin: 'other'` jobs stay out of the live list (D7). |

## Still failing (272), by spec:line
| Spec | Failures | Class |
| --- | --- | --- |
| ux-routes.spec.ts:102 | 73 | not classified yet |
| terminal-palettes.spec.ts:44 | 18 | not classified yet |
| ux-routes.spec.ts:112 | 14 | not classified yet |
| design-layout.spec.ts:324 | 10 | not classified yet |
| ux-routes.spec.ts:79 | 10 | not classified yet |
| design-layout.spec.ts:568 | 9 | not classified yet |
| repositories-panes.spec.ts:49 | 9 | not classified yet |
| runners-images-doctor.spec.ts:95 | 9 | not classified yet |
| a11y.spec.ts:57 | 6 | not classified yet |
| ux-look66.spec.ts:41 | 6 | not classified yet |
| ux-pool-size.spec.ts:60 | 6 | not classified yet |
| native-scrollbars.spec.ts:24 | 4 | not classified yet |
| runners-table-layout.spec.ts:10 | 4 | not classified yet |
| ux-run-page.spec.ts:11 | 4 | not classified yet |
| ux-text-size.spec.ts:39 | 4 | not classified yet |
| choice-align.spec.ts:96 | 3 | not classified yet |
| design-layout.spec.ts:404 | 3 | not classified yet |
| machines-panes.spec.ts:10 | 3 | not classified yet |
| pool-jobs.spec.ts:21 | 3 | not classified yet |
| pool-jobs.spec.ts:45 | 3 | not classified yet |
| pool-jobs.spec.ts:66 | 3 | not classified yet |
| pool-machines.spec.ts:18 | 3 | not classified yet |
| ux-queue-rows.spec.ts:15 | 3 | not classified yet |
| ux-runners-table.spec.ts:31 | 3 | not classified yet |
| ux-runners-table.spec.ts:75 | 3 | not classified yet |
| ux-term-help.spec.ts:72 | 3 | not classified yet |
| design-layout.spec.ts:460 | 2 | not classified yet |
| design-layout.spec.ts:515 | 2 | not classified yet |
| ux-run-page.spec.ts:70 | 2 | not classified yet |
| ux-table-cells.spec.ts:107 | 2 | not classified yet |
| deep-link.spec.ts:5 | 1 | not classified yet |
| deep-link.spec.ts:41 | 1 | not classified yet |
| design-layout.spec.ts:532 | 1 | not classified yet |
| flows-machines.spec.ts:22 | 1 | not classified yet |
| flows-machines.spec.ts:103 | 1 | not classified yet |
| flows-machines.spec.ts:165 | 1 | not classified yet |
| flows-machines.spec.ts:174 | 1 | not classified yet |
| flows-repos.spec.ts:117 | 1 | not classified yet |
| flows-repos.spec.ts:134 | 1 | not classified yet |
| help.spec.ts:24 | 1 | not classified yet |
| help.spec.ts:65 | 1 | not classified yet |
| help.spec.ts:73 | 1 | not classified yet |
| help.spec.ts:87 | 1 | not classified yet |
| jobs-doctor.spec.ts:15 | 1 | not classified yet |
| jobs-doctor.spec.ts:52 | 1 | not classified yet |
| jobs-doctor.spec.ts:81 | 1 | not classified yet |
| jobs-doctor.spec.ts:95 | 1 | not classified yet |
| jobs-doctor.spec.ts:196 | 1 | not classified yet |
| jobs-doctor.spec.ts:216 | 1 | not classified yet |
| jobs-doctor.spec.ts:243 | 1 | not classified yet |
| jobs-doctor.spec.ts:281 | 1 | not classified yet |
| jobs-doctor.spec.ts:325 | 1 | not classified yet |
| jobs-doctor.spec.ts:348 | 1 | not classified yet |
| keyboard.spec.ts:5 | 1 | not classified yet |
| keyboard.spec.ts:19 | 1 | not classified yet |
| keyboard.spec.ts:34 | 1 | not classified yet |
| keyboard.spec.ts:44 | 1 | not classified yet |
| keyboard.spec.ts:57 | 1 | not classified yet |
| keyboard.spec.ts:83 | 1 | not classified yet |
| offline-internet.spec.ts:18 | 1 | not classified yet |
| perf.spec.ts:62 | 1 | not classified yet |
| perf.spec.ts:77 | 1 | not classified yet |
| perf.spec.ts:96 | 1 | not classified yet |
| pool-jobs.spec.ts:81 | 1 | not classified yet |
| pool-setup-row-links.spec.ts:5 | 1 | not classified yet |
| registry.spec.ts:100 | 1 | not classified yet |
| repository-job-database.spec.ts:10 | 1 | not classified yet |
| repository-job-database.spec.ts:33 | 1 | not classified yet |
| runners-images-doctor.spec.ts:136 | 1 | not classified yet |
| settings-no-dead-bar.spec.ts:26 | 1 | not classified yet |
| ux-caret.spec.ts:57 | 1 | not classified yet |
| ux-caret.spec.ts:74 | 1 | not classified yet |
| ux-jobs-rows.spec.ts:105 | 1 | not classified yet |
| ux-jobs-rows.spec.ts:110 | 1 | not classified yet |
| ux-keyboard.spec.ts:73 | 1 | not classified yet |

Largest groups by message: ux-routes.spec.ts deep-equal (95, probably one cause on the new routes), design-layout and ux-* locator/visibility (old headings), terminal-palettes (18), timeouts at 30 s (about 25).

## Left
- Classify each group above (a/b/c), fix, rerun the failing files, then the full suite, then `branch_gate.py --base-ref origin/CRSP724-integration`, then push to CRSP724-integration.
- Elsewhere unit test `keeps other runners out of the live Jobs list` still fails (it renders an empty Jobs list even without the filter); not yet understood.
