# CRSP767 follow-up (owner 08 Dec 13:35: "do not block agents")
Branch CRSP767-screens-parity (continue it; draft PR #927). Read docs/work/agent-common.md "Cloud e2e gate recipe" first.
1. Build the "Owner addendum 08 Dec 10:14" items 1-7 in docs/work/CRSP767/brief.md (overview title line, cards, Runs now rows, Machines card) that the first run did not see.
2. The 4 "no primary" checks: owner D429, the live mark is not an action. The guard change itself is made by CRSP753 rerun 4 in e2e/tests/web-console/ux-guards.ts; do not edit that file, merge origin/CRSP753-ui-sync when it moves.
3. Commit your spec patch (14fc43c2 docs/work/CRSP767/specs.patch) as real spec files; pass the gate with the recipe. Never keep spec changes as a patch.
Final message first line READY or NOT READY.
