# CRSP773: retire the console screens the port replaced (RELEASE-134)

Owner decision D432: close #888; redo #894 (`CRSP736-wpd-cleanup`, stale on a 7 Dec base, conflicts with RELEASE-131) fresh on the RELEASE-131 code. Owner is away: take the option you recommend, note it in the report, continue.

## Base
Branch `CRSP773-retire-old-screens` from `origin/CRSP744-integration` (RELEASE-131 join). Draft PR to `main`. Push the branch and open the draft PR before any other work. Do not merge or rebase #894; read it for what it removed: `git log -p origin/main..origin/CRSP736-wpd-cleanup` (its PR body and commits list the screens).

## Not yours (other agents of this release, same base)
- CRSP763: Doctor, machine page tabs, Analytics extras.
- CRSP772: header/footer, Runner page, repository/GitHub tabs, Settings > Updates.

## Work
1. Find every old screen the port replaced (old Now, History, Setup, run and job screens and their routes, words, tests), as #894 did, on the current code. Keep a screen that is still reachable from the new navigation; list it in the report with why.
2. Old addresses redirect to their new page (an old-paths test, as #894 had), so bookmarks still work.
3. Remove the dead code, words and unit tests of removed screens. e2e specs: a spec that tests only a removed screen is changed to test its new page or its redirect; never delete, skip, rename or move a spec file.
4. Bundle size must not grow (`bundle-size.test.ts`).

## Tests and docs
Feature spec + change note `CRSP773` via docs_fold.py. Gate: the Cloud e2e recipe in `docs/work/agent-common.md`, then `branch_gate.py --base-ref origin/CRSP744-integration --no-publish` in the background. Report `docs/work/CRSP773/report.md` on your branch, pushed after every step. Final message first line READY or NOT READY.
