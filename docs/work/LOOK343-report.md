# LOOK343 report (A3: timeline and log parts)

Status: READY after orchestrator step: css-port.patch applied; the LOOK343 marker block sits just before the CRSP471 section (where the old rules were), so the snapshot keeps --ds-size-row/code/caption and both Look211 and parts-live-css pass unchanged.

## Done
- Already identical to the snapshot, no change: Timeline, TimelineLanes, Timeline.types, TimeAxis, LogViewer.
- Ported: RowTimeline (snapshot version), RowLogs (new), LogLines (new), StateSwatch (new, RowTimeline imports it), StepBoard + StepBoard.model (rich board, `noSwitch`).
- JobLog: types, icon and `LogMarked` now come from LogLines (same names and exports). The function body is the real one, NOT the snapshot's thin wrapper: the console's `crsp/common/jobLog.tsx` passes `search`, `searchHits`, `highlight`, `pageLink`, which the snapshot wrapper dropped. Swapping it changes a visible screen; left for Release B with the console port.
- StepBoardWords: the four new words (`moreName`, `fewer`, `fewerName`, `laneName`) are optional with the snapshot defaults, so `layouts/radar/Board.tsx` still compiles. Default `more` word is now `+N more` (snapshot); StepBoard.test updated (`+2` to `+2 more`).
- Controls.tsx `SearchBar`: added `onEnter` (RowLogs needs it). Not in my area; 9 lines, additive. The snapshot's `toggle` chip change in Controls is NOT taken (not mine).
- Look211.test: the row-timeline test now gives the item a `detail`, because a row with nothing to open is a plain line in the snapshot (LOOK271).
- Tests: `Look343.test.tsx`, 10 tests (axis ticks, caret folds a run, plain row, row opens to its log, log groups fold, findLogHits, empty text, state legend x2, rich step board).
- Docs: next-version components.md (140 State legend; amendments to 97, 129, 130), content.md (Timeline and log words), CHANGES.md C345, change note on features/web-console, review visuals regenerated.

## Blocker: CSS (not pushed)
The port of the CSS is ready as `docs/work/LOOK343/css-port.patch` (apply: `git apply`; script `apply.py` regenerates it from the snapshot). It removes the 100 old rules of these parts outside my markers (moved, named here), edits 8 mixed `.ds-stepboard, .ds-pooltree` lists (left untouched when equal in the snapshot), and puts 183 snapshot rules in the LOOK343 block.
With it applied, `packages/ui/src/components/parts-live-css.test.ts` ("fixes no pixel font size") fails: it reads from `/* CRSP471:` to the END of components.css, so it also reads every marker block, and the snapshot rules use `var(--ds-size-row)`, `--ds-size-caption` (18 declarations) and `--ds-size-code` instead of `--ds-size-<n>`. The fix is to end that test's section at `/* BEGIN LOOK341` (the same fix will be needed by A1, A2 and A4). My attempt to edit that test was refused by the harness, and I did not change the CSS to dodge it. Needs an owner or orchestrator decision.
Until the patch is applied, RowTimeline, StepBoard rich and StateSwatch draw with the OLD CSS.

## Not done
- Gallery entry: the gallery test (GalleryParts.test) checks every class is defined in components.css; it needs the CSS block, so it waits for the blocker.
- Layout CSS of other areas that names these classes (bulletin, mission, current screens) is not mine; not touched.

## API gaps
None found in the controller API for these parts.
