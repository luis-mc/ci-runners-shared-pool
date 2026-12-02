# CRSP518: choice chips and label-over-value facts as design-system components (Z)

Branch `CRSP518-integration`, base `origin/main`, draft pull request. Read `AGENTS.md`, `common.md`, the design-system checklist, `docs/design-system/` (the highest numbered folder, `next-version/`, `CHANGES`, `components.md`, `tokens.md`, `content.md`, `ux-rules.md`), and `U.md` and `V.md` in this folder. Public repository. No Co-Authored-By or AI attribution. Never touch `.gitleaksignore` or `.gitleaks.toml`. Cloud sandboxes cannot push e2e spec files: put each in the pull request body.

## What the owner decided

The owner likes two things from the layout prototypes (Mission Control add-machine, Mission Control and Radar Machine pages) and wants them as real components, available to every layout and screen, not layout-local CSS:

1. **Choice chips.** A choice among a few options (System: Linux, Windows, macOS; How to join; Turn on: this repository, all) is a row of bordered chips, a radio dot in each, the selected chip outlined in the accent colour, a small-caps label above the row.
2. **Label-over-value facts.** A key-value pane sets each fact as a small-caps label above its value, two facts per row (one on narrow screens), a thin accent bar at the left of each fact.

This supersedes the earlier "layout-local" advice in `V.md` for the shared parts: the layout agents keep their own CSS where they already have it; this task makes the parts themselves available.

## Build

1. Add both components to `docs/design-system/next-version/components.md` first, with a `CHANGES` entry: name, anatomy, states (default, hover, focus, selected, disabled, error), keyboard (arrow keys move within the chip group, Space selects), label association and roles (a radio group, not a custom widget), tokens used (no new colour token unless unavoidable, and then added to `tokens.md` first), narrow-screen behaviour (393 px: chips wrap to rows, facts one per row), when to use which, and when not. Cite CORE-1 to CORE-7 and the UX rules that apply by ID. Words only in `content.md`.
2. Implement them in the shared UI package (`@crsp/ui`) as parts with a props-only API, using the shared tone and spacing tokens, no page-local CSS or `style=`. Accessibility: a real radio group, visible focus, selected state not by colour alone.
3. Adopt them where the owner saw the problem, in the shared (non-layout) screens: the add-machine wizard option choices, the Turn on / Turn off scope choices, and the key-value panes on Machine, Runner and Repository pages (Facts, Service, Backends, Pool size). Keep every word, link and value the screens have now. The wizard behaviour comes from the shared wizard part and does not change.
4. The no-app-CSS scan, the DOM layout test at 360, 393 and 1300 px and the wizard behaviour tests stay green; no entry is added to a known list. Add unit tests for the two parts (keyboard, selected state, disabled, narrow layout) and update the design-system gallery or review page if one lists components.
5. The three layout pull requests (Radar #638, Mission Control #640, Bulletin #641) are open at the same time and edit layout CSS and layout folders: do not touch `packages/ui/src/layouts/**`. Merge `origin/main` before you open the pull request for review.
6. Docs: the design-system `CHANGES`, the feature specs of the screens you touched (`docs_fold.py note`), `docs_check.py` green.

## Acceptance

Screens rendered at 360, 393 and 1300 px in the Terminal layout (default), before and after, for the add-machine wizard and one Machine page. Tests as above. Report in the pull request body: what the owner approves (the two component entries), changed files, tests with results, shared parts by name, checklist with rule IDs, not done. Final answer: READY or NOT READY, pull request number, head sha.
