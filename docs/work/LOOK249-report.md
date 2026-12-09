# LOOK249 report (G5 of LOOK243: e2e specs settle)

Status: DONE, see Result. Branch LOOK249-e2e-specs-settle from origin/main 5ebc6284. Release RELEASE-137. Draft PR #951.

## Result in one table

| Item | Outcome |
|---|---|
| OPT-8 networkidle -> in-flight settle | NOT SHIPPED. Measured: it makes checks run on half-loaded pages (D448). Evidence below. `networkidle` stays everywhere. |
| OPT-24 load once per mode | DONE in `ux-card-title.spec.ts` (36 loads -> 12). analytics-legacy, registry, runners-images-doctor NOT changed (reasons below). |
| OPT-30 fake clock | DONE in `pool-change-progress`, `jobs-doctor:114`, `flows-machines:14`, `exports-stop` (7 tests). `pool-name:87` tried, no gain (< 0.3 s), reverted. |
| OPT-31 Help e2e twin | KEPT (D454). The unit twin does not run on every run (below). `Help.test.tsx` not touched. |

Files changed: `e2e/tests/web-console/{ux-card-title,pool-change-progress,jobs-doctor,flows-machines,exports-stop}.spec.ts`. No other file.

## Measure (Playwright JSON reporter, 4 workers, CI=1, local box; same 18 files, 311 tests, before and after)

Files: analytics-legacy, notifications, perf, pool-jobs, registry, repositories-panes, runners-images-doctor, runners-table-layout, ux-queue-rows, ux-card-title, pool-change-progress, jobs-doctor, flows-machines, exports-stop, pool-name, help, ux-guards-selftest, offline-internet.

| | wall | sum of test times | tests |
|---|---|---|---|
| before (1 run, main 5ebc6284) | 126.6 s | 430.4 s | 311 pass |
| after run 1 | 101.7 s | 380.5 s | 311 pass |
| after run 2 | 100.9 s | 380.1 s | 311 pass |
| after run 3 | 102.6 s | 386.6 s | 311 pass |

Per file, sum of test seconds (before -> after 1 / 2 / 3):

| file | before | after |
|---|---|---|
| ux-card-title | 38.9 | 15.2 / 15.8 / 15.5 |
| pool-change-progress | 19.6 | 9.2 / 9.1 / 9.6 |
| exports-stop | 22.9 | 12.8 / 13.6 / 14.8 |
| jobs-doctor | 15.2 | 11.9 / 12.3 / 12.9 |
| flows-machines | 9.8 | 8.0 / 7.7 / 8.1 |

Saving: about 48 worker-s on these files = about 0.2 runner-min per full run (audit estimate for the shipped part: 0.23 + 0.08 minus the parts not shipped). The wall drop (25 s) is larger than the sum drop on this box because ux-card-title and pool-change-progress were the long poles. The "before" is one sample; the other files move by noise (+-1 s).

## Coverage proof

- Test titles: `before` list (311) and each of the three `after` lists are identical (`diff` empty). Every case runs, none skipped, flaky 0.
- Assertions: `expect(` lines per touched file, origin/main vs head: pool-change-progress 16/16, jobs-doctor 65/65, flows-machines 34/34, exports-stop 38/38, ux-card-title 2/2, help 26/26. The diff only adds `page.clock.install()` / `page.clock.runFor()` calls and constants; no assertion, timeout, width, mode or theme is removed or changed.
- ux-card-title: still 6 themes x 2 modes x widths 360, 393, 1300; the same `.ds-pane__title` count and `titleOverlap` measure run at each width; the page loads once per mode and `setViewportSize` + `frames()` moves it between widths (what ux-routes does).
- Removed cases: none (D454 removal not used).
- Run 3 times, 18 files each, all green. Typecheck: `tsc --noEmit -p e2e` clean.

## Why OPT-8 was not shipped (D448: every check on every run)

I built `settled.ts` as audited (count request / requestfinished / requestfailed per page, tracker attached in the mock `install()`, return when 0 on two checks two frames apart, fall back to networkidle after 5 s) and wired `ux-guards.settle`, `openFolds` and the call sites.
1. `ux-card-title` failed 6 of 6 (`.ds-pane__title` count 0 after the settle). Request log of one load of /analytics/insights: the page's data calls start 150-250 ms after the first wave has finished (`useLoad` waits `REFRESH_WAIT_MS` = 150 ms, and the screen chunk and `me` calls come first). In that gap nothing is in flight, so an in-flight count says "settled". `networkidle`'s 500 ms window covers the gap; that is what the audit's saving was made of.
2. The other specs still passed, which is the problem: they pass on a page that is not loaded. I probed every `settled` call of 15 spec files (109 loads): the page kept growing after the settle returned, by 150-270 DOM nodes on /analytics/insights (15 loads), /analytics/guardrails, /analytics/tests, /analytics/finding/1, /pool/shared/images (+ tabs retention and mirror) and /pool/repositories/turn-on. Layout, axe and overflow checks there would have run on a partial page.
3. Gap probe over all 73 console routes (dark, data): the longest quiet gap between request waves per route is 266-287 ms for the slowest dozen. A quiet floor under about 400 ms would sit on that gap and flake under load; at 400 ms it saves 100 ms of 500 per load (about 0.4 runner-min) for a thinner margin than today. Not worth it. A real fix needs an app signal for "page has its data" (not a test change), which is outside G5.
4. `perf.spec.ts:88` also stays on `networkidle` on its own: its `response` handlers read bodies asynchronously and the 500 ms window is what lets them finish before the budget assertion.

`offline-internet.spec.ts:43` stays on `networkidle` (the quiet window is the evidence), as the owner said. `design-layout.spec.ts` is in `e2e/tests/`, outside G5's files; not touched.

All OPT-8 edits were reverted; `settled.ts` is not in the branch.

## OPT-24 parts not shipped

- analytics-legacy: the audit merges the 3 widths of a path into one test. That turns 24 cases into 8, so the case count is not equal (D448 rule of this task). Not changed.
- registry:40 and runners-images-doctor:124: running `expectDomLayout` only in the 1300 px test drops the call in the 360 and 393 px tests. Each call is judged against the known list under its own screen name (`<name> <width>`), and starts from a page loaded at that width. Dropping two of three calls drops those judgments. Not changed.

## OPT-30 notes

`page.clock.install()` before `goto`, then `page.clock.runFor(<poll period>)` after the answer changes: 1000 ms for the plan wizards (TIMING.planPollMs), 3000 ms for Doctor (POLL_MS), 2000 ms for the join code (TIMING.joinPollMs). The clock keeps running in real time too, so a missed poll is still caught by the expect timeout. Fake time starts at the real now, so the Doctor "last run is old" rule is unchanged. All assertions and their timeouts stay.

## OPT-31 (D454): Help e2e test kept

`help.spec.ts` "an address that is not a topic says so" asserts h1 `No such topic` at /help/where. `Help.test.tsx` "says so for an address that is not a topic" asserts h1 `HELP_WORDS.notFoundTitle` (= `No such topic`, helpWords.ts:18) plus the text. The assertion is the same, but it does not run on every run: `scripts/delivery/ci-areas.json` maps the `e2e` area (a change under e2e/) to `e2e-shards` and not to `web-tests`,. A run that changes only e2e files would then lose this check. Kept; nothing removed.

## Commits and gate

Commits say `Docs: none, CI speed-up`. No .gitleaksignore / .gitleaks.toml change, no --no-verify, no override.
