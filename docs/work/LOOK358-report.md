# LOOK358 report (Release C of LOOK353)

Base: origin/LOOK352-port-parity 12a39abd0. Draft PR #1023.

## Questions foreseen, safe default taken (no one can answer live)
1. Bulletin 393 px fix: change the phone `.ds-segmented__option` / `__item` rules in bulletin.css with token sizes only. Default: touch only the rule that measures wrong; keep 44 px targets (guard).
2. A difference caused by a guard (44 px targets, UX-16): listed as left, never exempted.
3. A difference that is prototype data (fixture counts, clock): listed as left.
4. New words: none planned; any goes under "For LOOK357" in the PR body, not content.md.
5. Layout CSS change: change note via docs_fold.py on the web-console feature spec.
6. e2e spec files: cannot pass the cloud gate when new; default: no new specs, run existing ones for touched routes.
7. Checks page differences needing a new shared part: default list as left, no hand-made markup.

## Open decisions
(none yet)

## Progress
- Setup done (Node 24, pnpm install).
