# LOOK239 report

Two spec files regrouped to open each page once (owner pattern D388 / CRSP750). No assertion removed or loosened.

## Changes
- a11y.spec.ts: one test per look x screen (79 screens x 2 looks = 158 tests). Page opens in dark, axe + h1/main/look/focus checks, then light is set the way the spec did (data-theme attribute + emulateMedia), repaint wait (2 animation frames), same checks again. All checks are expect.soft; every message names look and theme. Looks stay separate tests: the look is the preferences record read at load (layout, theme name), a reload would be needed. Focus-order tests unchanged. Before the second first-Tab the focus start is put back on the body so it is a real first Tab.
- ux-action-bar.spec.ts: one test per url (73). Opens at 360, then setViewportSize for 393 and 1300 (heights from the guards' table), soft expects naming the width.
- networkidle kept: the repo's own settle() (ux-guards) uses it and no per-page data signal exists that is stable across all 79 screens.
- e2e-weights.json keys are files, not titles: no change needed.

## Coverage (same sets, compared by script from `playwright --list`)
- (look, theme, screen): before 316, after 316, sets equal.
- (url, width): before 219, after 219, sets equal.
- Tests listed: before 539, after 235 (focus-order tests 4 unchanged).

## Wall time, both files, 4 workers, local sandbox
- Before: 9m57s (539 passed).
- After: run 1 6m53s, run 2 6m42s, run 3 7m03s; 235 passed each, no flake.
