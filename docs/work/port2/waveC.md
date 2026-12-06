# Port wave C: rules that override the P-briefs (06 Dec 04:05)

- **Base:** branch off `origin/CRSP682-integration` (RELEASE-118 join 1, head 4bfd15e9: main + RELEASE-116 + RELEASE-117 + P5-P15, P17, P19, P22, P23, P25, P26 + LOOK175 six layouts removed), never off main. Your deps are all in it.
- **Draft PR:** base `CRSP682-integration` (not main): `gh api repos/luis-mc/ci-runners-shared-pool/pulls -f base=CRSP682-integration -f head=<branch> -F draft=true -f title=... -f body=...`. If that call is refused, do not retry or work around it; say so in your final message (the session opens it).
- **E2E specs:** the pre-push e2e gate cannot run in the cloud (no browser download). Do NOT commit changes under `e2e/`. Write the full spec change as a patch at `docs/work/<TASK>-e2e.patch` (`git diff -- e2e/ > ...` before you reset those files) and commit that; the session applies and runs it on the owner's PC at the join.
- **Layouts:** the six removed layouts (classic/Frames, Tree, Pulse, Ledger, Greenhouse, Pool Map) are gone; see `removed-layouts.md`. Setup tabs: `setup-tabs.md`.
- **Report:** `docs/work/<TASK>-report.md` on your branch, first line `READY` or `NOT READY`. Push after every step.
