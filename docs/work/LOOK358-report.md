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
1. Windows scrollbar room at 393 px: prototype reference keeps 15 px at the right on a phone, console keeps the room from 600 px only (D484/LOOK266, UX-122). Default: left as is (owner decision); causes the 105 vs 69 px tab row. Option: `scrollbar-gutter: stable` on phones.
2. Terminal reference text is upper case (prototype scheme), console Terminal is not. Default: left, D469.

## Progress
- Setup done (Node 24, pnpm install).
- Item 1: Runs/Jobs 199.4 -> 152 px (bulletin.css phone rule). Tab row 69 vs 105 px: not a console bug (see decision 1).
- Item 2: Checks page: breadcrumb removed (useNoCrumbs). Rest left (banner, Commands 44 px guard, scrollbar 15 px, data).
- Item 3: Radar Board tab 56.8 px matches 57; history row heights differ by prototype data (wrapped titles).
