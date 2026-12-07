# LOOK222 report: compact page top (D363, D364)

Branch `LOOK222-compact-page-top` from `LOOK219-mobile-lists-menu`; draft PR #909 to `LOOK145-prototype-review`.

## What changed
- **Shared part (`packages/ui` layout.tsx):** `PageHeader` gains `facts` (counts on the title line, muted ` · `, tone only on state numbers; reuses the summary line items, now exported as `SummaryItems`), `live` (`PageLive`: live dot + time of last change; full sentence is the button's name and tooltip; a press/tap shows it in a box under the title line, closed by a press outside or Escape; phone shows dot + time only), `controls` + `count` (the one control row). New `PageControls` (the same row, used under section tabs on Jobs). Segmented choices in the row are compact (`--ds-space-2` side padding, target size kept). A page that passes none of these renders as before.
- **Breadcrumb:** Radar frame draws its prompt line (`❯ crsp Area > Page /address`) only with its command field (the prototype passes none, the console does, so the console is unchanged). Detail pages keep the one shared breadcrumb: run and job (already), Shared services pages (already), and now machine, runner and Setup repository pages (`setupCrumbs`; none on a Not found page).
- **Summary sentences** moved to Help > Live and history > "The top of a page" (Runs, Runs history, Repositories history, CRSP sentences); the other leads became count facts.
- **Pages (list):** CRSP overview, Pool Repositories (Live, History), Runs (Live, History), Jobs (Live, History, Issues), Setup Repositories, Machines, Runners, Images, GitHub App, Cloud connectors, Doctor, Analytics. Settings: no counts, live or controls, so unchanged except the prompt line going (its lead is guidance, kept).
- Not touched: FilterBar internals (LOOK221), Table/rows (LOOK220). FilterBar is only placed in the control row.
- Words: `TOP_WORDS` in words.ts; content.md "Page top words, LOOK222"; components.md 1, 2, 12; CHANGES entry; web-console spec (Radar prompt line) + change note LOOK222.

## Height from page top to first content block (px, document top to the first block after the page top)

| Route | 393 before | 393 after | 1300 before | 1300 after |
|---|---|---|---|---|
| /overview | 447 | 377 | 291 | 209 |
| /repositories | 728 | 589 | 436 | 298 |
| /repositories/history | 522 | 410 | 352 | 291 |
| /runs | 824 | 589 | 488 | 298 |
| /runs/history | 759 | 642 | 404 | 335 |
| /jobs | 857 | 738 | 489 | 355 |
| /jobs/history | 909 | 815 | 481 | 399 |
| /pool/repositories | 643 | 590 | 352 | 291 |
| /pool/machines | 785 | 711 | 437 | 355 |
| /pool/runners | 753 | 659 | 437 | 355 |
| /pool/shared/images | 523 | 421 | 360 | 286 |
| /pool/shared/github | 507 | 388 | 344 | 286 |
| /pool/shared/cloud | 567 | 465 | 397 | 339 |
| /doctor | 365 | 299 | 267 | 209 |
| /analytics | 568 | 433 | 384 | 298 |
| /settings | 370 | 337 | 267 | 234 |
| /runs/46929866464 | 538 | 505 | 311 | 279 |
| /pool/machines/gameroompc | 467 | 459 | 300 | 303 |
| /pool/runners/gameroompc/pool-1 | 471 | 463 | 332 | 336 |
| /pool/repositories/luis-mc/moobable | 592 | 584 | 385 | 389 |

Runs: 824 -> 589 at 393 px (-235), 488 -> 298 at 1300 px (-190). Detail pages change little (only the prompt line went; the breadcrumb is now there instead).

## Checks
- Prototype typecheck: pass.
- `packages/ui` vitest: 132 files, 1390 tests pass before the new tests; new `PageTop222.test.tsx` (5) and radar frame test (prompt line without command field) pass.
- `scripts/design` vitest: 12 files, 240 tests pass.
- Headless 360, 393, 1300 px on all 20 routes above: 0 console errors, 0 sideways scroll, 0 overlapping page-top controls.
- docs_check --strict: 0 errors 0 warnings (luismc-docs at the CI pin db9a623).
- Screenshots: `docs/work/LOOK222/before_*.png`, `after_*.png` (`after_393_runs_live_open.png` shows the tapped live sentence).

## Notes for the owner
- At 393 px the live dot wraps under the title when title + facts fill the line (Runs, Jobs); at 1300 px it is on the title line.
- The phone filter boxes still stack: LOOK221 makes the filter part collapsible; it then sits in this control row.
- Runs facts say "failed" (owner's mock) while a row says "failing".

## Design system checklist
- [x] CORE-1, CORE-3, CORE-5 checked (one place for counts, plain words, no duplicate place).
- [x] next-version followed: components 1, 2, 12; content "Page top words, LOOK222"; ux-rules UX-16, UX-17, UX-58, UX-68, UX-86.
- [x] Shared parts used: `PageHeader`, `PageControls`, `SummaryItems`, `Segmented`, `FilterBar`, `Tabs`, `Breadcrumbs`.
- [x] No hand-made button bar/table/tab row; no app CSS, no `style=`.
- [x] Layout at 360, 393, 1300 px checked headless; no known-list entry added.
- [x] New words in content.md; component changes in next-version with a CHANGES entry.

## CI lint failure on 9c2de020 (2026-12-07)

- `scripts/ci/test_ci_areas.py::AreaMap::test_every_tracked_file_is_mapped` fails: 79 tracked files under `apps/ci-run-prototype/` have no area in `scripts/delivery/ci-areas.json`.
- Pre-existing: the same 79 files are unmapped on the PR base `origin/LOOK145-prototype-review` (b8a3c283). This branch adds no new unmapped file.
- Not fixed here: `ci-areas.json` is shared CI config outside LOOK222's scope. Owner decision needed: map `apps/ci-run-prototype/` to an area on the base branch.

## CI web tests failure on 9c2de020 (2026-12-07)

- 3 `apps/controller-console` tests fail: RunPage ×2, MachineDiskFloor ×1 (the text "10  GB" has a double space).
- All 3 also fail locally on the base `LOOK145-prototype-review`, so this is pre-existing. This branch touches no `apps/controller-console` file.
- Draft PR comment: `docs/work/LOOK222/pr-comment-draft.md` (not posted).

## CI status (2026-12-07 20:35 Lisbon)

- On 8038f55a, CI, dev-standards and website all succeeded, and the PR is mergeable (clean).
- This head and 075432b3 change only the report, so CI skipped its code jobs. The code jobs last ran on 9c2de020. There, `lint` and `web tests and lifecycle conformance` failed only on the pre-existing base failures described above. Every other job passed or was still running when last checked.
- Expect those two failures to come back on any full run until the base is fixed.
