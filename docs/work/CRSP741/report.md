# CRSP741 report

Status: NOT READY. Local checks pass except one e2e case that fails on main too; the spec changes are held as a patch.

## Done
- D359: console first-load JS target 400,000 gzip (`bundle-size.test.ts`); hard budget in `perf-budgets.json` was 307,200 (below the target), raised to 400,000 so they agree; R6.14 spec text updated.
- D360: UX-119 + CHANGES C12 in `docs/design-system/next-version`. `ux-guards.ts`: pane guard skips everything inside `.ds-docs__body`; primary guard ignores buttons inside it, and the phone Topics button (`.ds-docs__menu-button`, a switch like a tab). Other pages fully checked. No known-list entry. `action-bar-scan.ts` does not flag Help (no change needed).
- Guard tests added to `ux-guards-selftest.spec.ts` (pane breach outside the body still fails; primary counted outside it). Also the rowActionWords good case uses `Remove` (`Delete` is no longer a Row action word, CRSP712).
- Change note CRSP741 on web-console; docs rebuilt with the pinned scripts, `docs_check --strict` 0/0.

## Local checks
- console typecheck, lint, 1702 unit tests (incl. bundle test); `packages/ui` 1240; `scripts/design` 250; root typecheck and lint: pass.
- e2e (help, ux-keyboard, ux-routes, design-layout, selftest; 3135 cases): 3134 pass, 1 fails: `ux selectAll: /setup/pool (data)` (rows can be ticked, no Select all N / Clear). It fails the same way on the base commit d0e7901f (checked in a clean worktree build), so it is not from this branch (RELEASE-128 Pause/Remove on the Pool page). Not skipped or quarantined.

## Why the specs are not on the branch
The pre-push gate refuses changed specs without a passing `.delivery/gate-result.json`; that one failure keeps the record red. The 5 spec files are in `specs.patch` (`git apply docs/work/CRSP741/specs.patch` on top of this branch; it replaces the CRSP740 patch). The orchestrator applies them at the join once `/setup/pool` Select all is fixed (or owner accepts it).

## Open
1. `/setup/pool` Select all N / Clear missing while rows have tick boxes (UX-12). Needs its own task.
2. Test env: Playwright 1.65 wants chromium headless shell 1255; the sandbox has 1243 (I linked it).
