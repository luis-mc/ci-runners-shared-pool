# CRSP578 report: ledger layout part 2

Verdict: NOT READY. Draft PR #685 into CRSP564-layout-ledger, head 57004dfe.

Done: branch CRSP578-ledger-setup cut from origin/CRSP564-layout-ledger; merged origin/CRSP555-integration, origin/CRSP529-integration, origin/main (clean). Draft PR open.

Blocked: `pnpm install` stops, repo needs Node >=24, sandbox has v22.23.5. A try to get Node 24 / skip the engine check was denied by the permission classifier, so no build, no shots, no pairs.

Routes (machines, machine, runner, add-machine, repositories, suggestions, ux frame): not started, no share measured.

Notes for the rerun:
- Prototype is on origin/LOOK76-console-concepts (not in main): apps/console-concepts/src/layouts/ledger/*.
- Ledger app layout has only Frame, Preview, css, tokens in packages/ui/src/layouts/ledger; route screens are unbuilt, needs real work.
- Shots tooling: origin/CRSP511-shots docs/work/CRSP464/shots/bulletin/tooling/.
- Needs an environment with Node 24 (or owner approval to relax the engine check).
