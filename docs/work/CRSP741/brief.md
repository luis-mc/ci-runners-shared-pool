# CRSP741 brief: finish CRSP740 (Help port) with the owner's two decisions

Continue branch `CRSP740-help-port` (draft PR to main; stay draft). Read its `docs/work/CRSP740/report.md` first. Rides RELEASE-129 (CRSP724) by owner decision.

## Step zero
`git fetch origin CRSP590-work-notes CRSP740-help-port && git show origin/CRSP590-work-notes:docs/work/agent-common.md`; do its Setup line. `git checkout -B CRSP740-help-port origin/CRSP740-help-port`. Add `docs/work/CRSP741/report.md` (start note), push.

## Owner decisions (07 Dec)
1. D359 bundle: "move target to 400KB". Set the console first-load JS target to 400,000 bytes gzip in `apps/controller-console/src/bundle-size.test.ts` (and the rule text R6.14 / the spec line that states the target). If the hard limit is below the new target, raise it to the same 400,000 so the two stay consistent; say so in the report.
2. D360 guards: exempt the shared docs layout body. The pane guard and the action-bar primary guard (`ux-guards.ts`, the ux-routes checks, `scripts/design/action-bar-scan.ts` if it flags Help) skip content inside `.ds-docs__body` only; every other page stays fully checked. Write it as a design-system rule in `docs/design-system/next-version/ux-rules.md` (docs pages are prose, not panes) with a CHANGES entry, and add a guard test that a pane breach OUTSIDE `.ds-docs__body` still fails. No known-list entries.

## Then
- Re-apply the e2e spec changes the CRSP740 agent parked as a patch in `docs/work/CRSP740/` (see its last commit), run the affected Playwright specs (help, ux-keyboard, ux-routes, design-layout) so `.delivery/gate-result.json` records the pass, and push them. Never rename, skip or quarantine a spec.
- Console typecheck, lint, unit tests, `packages/ui` tests, `scripts/design` tests; docs regenerated only with the luismc-docs version CI pins.
- Owner (07 Dec): no separate CI run for this branch; it joins RELEASE-129 and is proven by that release's one CI run. So: push, do NOT wait for or trigger branch workflows; READY = all the local checks above pass and the branch is pushed. Retarget nothing; the orchestrator joins it.

## Rules
Never `--no-verify`, never bypass hooks, never `DELIVERY_FREEZE_OVERRIDE`, never touch `.gitleaksignore`/`.gitleaks.toml`. No AI attribution. `docs/work` stays on the branch. Final message first line READY or NOT READY, then head sha, PR number, local check results, what changed.
