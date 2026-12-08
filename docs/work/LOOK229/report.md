# LOOK229 report: Remove runner and Remove machine wizards (D379)

Status: READY (local checks pass, branch pushed). Branch `LOOK229-remove-wizards` from `origin/LOOK145-review-1207`. No PR, no CI (owner, 07 Dec).

## What changed
- `objectactions.tsx`: Remove no longer asks inline; it opens the wizard address (`removePath`). Busy and removed states stay.
- `removewizards229.tsx` (new): `RemoveRunnerScreen` and `RemoveMachineScreen`, both on the shared `Wizard` (steps Choose, Review, Removing, Done). The page passes data only (phase, step content, live events, progress list); step, lock, Stop and busy come from the part.
  - Runner: Choose (its running job: wait or stop now; shows the job), Review (deregistered, container/VM/service removed, slot freed, Add runners brings it back), Removing (live log + progress list, Stop until the last step), Done (result, Back to runners) or Failed (reason + Try again).
  - Machine: Choose (running jobs wait/stop; uninstall crsp or only forget it, uninstall disabled with reason when offline; keep or delete images and caches with sizes), Review (N runners deregistered with names, slots, crsp, disk, what stays), Removing (one progress row per runner + log, Stop), Done / Failed + Try again.
  - Store: last step calls `setRunnerPhase(name, 'removing')` (ends `removed`) or `flip('gone-<id>', true, ...)` (ends `gone-<id>`); the wizard reads the store to reach Done. Audit lines via `log`.
  - Addresses: `/pool/runners/:machine/:runner/remove`, `/pool/machines/:id/remove` (main.tsx). A finished removal is kept per address in sessionStorage, so a reload opens Done after reload. `?wizard=<state>` opens a state; `?pause=1` holds the demo.
- `runner12.tsx`, `setup6.tsx`: pass `removePath`.
- Words: `REMOVE_WORDS` in words.ts; content.md section "Remove runner and Remove machine words, LOOK229"; CHANGES entry LOOK229; review visuals rebuilt.

## Checks
- `pnpm --filter ci-run-prototype typecheck`: pass.
- eslint on touched files: removewizards229, objectactions, runner12, words: clean. main.tsx (1) and setup6.tsx (3) errors are pre-existing on the base (same count with my change stashed), not on lines I touched.
- prettier: clean on new/changed files.
- `vitest run scripts/design`: 12 files, 240 tests pass.
- docs: `docs_index.py build`, `docs_check.py --strict`: 0 errors, 0 warnings.
- Headless Chromium, both wizards x 8 states (first-run, ready-to-review, running, paused, stopped, failed, done, done-after-reload) x 360/393/1300 px: 48/48 no console errors, no sideways scroll, no overlap of step or bar buttons, no later step pressable. Screenshots here (`runner-*`, `machine-*`).
- Live flows (no `?wizard`): runner page Remove -> wizard address -> reload keeps it -> Next -> Remove pool-2 -> paused (job) -> running -> done; reload -> done-after-reload; runner page then shows "removed". Machine: start -> Stop -> stopped -> Continue -> done; machine page shows "removed". While running the primary is disabled, busy "Removing", described by the live line; Stop shown until the last step.

## Wizard part (not edited; for the owner)
1. Failed primary label is fixed to "Try again" (brief says Retry); no prop to rename it.
2. In `stopped` the part treats the wizard as at its end: Removing is ticked and Done is the current step, though the work did not finish (same in the LOOK213 repository wizards).

## Seen, not mine
- The routed page remounts once about 0.5 s after a full load (also resets the Add repository wizard of LOOK213). A press in that first half second is lost. Probably in the prototype frame; worth a separate task.
