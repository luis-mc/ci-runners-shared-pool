# LOOK230 report: shared wizard part, failed label and stopped state (D386)

Status: READY (review prototype only; no PR, no CI per brief)

## Done
- Setup (Node 24.23.0, pnpm, gitleaks 8.30.1, golangci-lint 2.15.0, docs scripts); branch `LOOK230-wizard-part` from origin/LOOK145-review-1207.
- `packages/ui` Wizard: new optional prop `tryAgainLabel` (default "Try again") for the failed primary; press still `onTryAgain`.
- `packages/ui` Wizard: phase `stopped` keeps the current step on the work step the page passes (`current`), not ticked, marked with the shared `Status` (kind off, ○, word "Stopped"), `data-stopped`; Done and later steps stay locked. Back and the stopped primary (`endPrimary`, else Start again) unchanged. Applies to every wizard on the part (wizards213 repository wizards, ready6, removewizards229, controller-console wizards).
- Remove wizards (removewizards229) pass `tryAgainLabel={W.retry}` ("Retry"); failedMachine note says "Retry finishes the rest".
- next-version: UX-30 and component 4 no longer say a stopped job ends at Done; component 4 gains "Failed primary words" and "Stopped step"; content.md gains Retry and Stopped rows; Remove words row updated; CHANGES entry LOOK230; review visuals regenerated.

## Checks
- Typecheck (pre-push, all packages): pass. ESLint touched files: pass. Prettier: pass.
- `vitest run scripts/design`: 12 files, 240 tests pass.
- `packages/ui` vitest: 137 files, 1422 tests pass (Wizard.test.tsx 18, 5 new for LOOK230).
- `apps/controller-console` vitest: 9 failures, all pre-existing and unrelated (Runners, Machines, SizePage, RunPage, Insights...); base without the change fails 10. No wizard test fails.
- Headless Chromium 360/393/1300 px: remove-runner, remove-machine, repo-add, repo-remove (failed, stopped, done, done-after-reload) and ready (failed, stopped, done; ready6 has no done-after-reload state): 57/57 no console errors, no sideways scroll, no step/action-bar button overlap. Stopped: work step `now` + "○ Stopped", Done `later`. Failed primary: Retry on Remove wizards, Try again elsewhere. Screenshots in docs/work/LOOK230/.
- docs_check --strict: 0 errors, 0 warnings.

## Open question for the owner
- "Retry" is a retired word in v4 and next-version content.md (use "Try again"). D386 asks the Remove wizards to say Retry, so the prototype says it (the prototype is outside the retired-word guard). Kept Retry retired for the product apps; un-retire it, or keep the exception prototype-only?
