# Design system: next version (draft)

<!-- status:start -->
**Status:** draft. Not approved. Created on 2026-12-06 as a full copy of `v5`; the apps follow `v5` until the owner approves this draft.
<!-- status:end -->

> **Starter.** Every item in this version is a starter item. Keep, change or delete each one before v1 is approved.

This draft is a full, project-neutral starter design system. It holds UX rules, shared components, tokens and the words users see. The change list is in [CHANGES.md](CHANGES.md).

## Order of work

1. Look at the project's own styles. Replace the starter token values in [tokens.md](tokens.md) with the project's values only if the owner agrees.
2. Read [ux-rules.md](ux-rules.md). Keep, change or delete each rule. Add the project's own.
3. Read [components.md](components.md). Set each Source to a real path. Delete components the project does not need.
4. Read [content.md](content.md). Change the action words to the project's words.
5. Add a `CHANGES.md` entry for each change. Rebuild the gallery with `design_system.py visuals`.
6. Show the gallery to the owner. Promote only with the owner's recorded approval.

## What the apps do not follow yet

The changes of this version that the apps still have to build. One line per change, `- C<n>: what the apps must do`. Empty for a new version.

- C16: build the pane frame, reverse-video selection, key-hint bar and the six themes with their Settings choice (LOOK2).
- C148: change the table text of every list to the new UX-72: wrap, break, ellipsis plus tooltip and tap to expand (cell full-text, component 62); retire the `rowHeights` guard (LOOK40).
- C150: build the runner timeline, cell full-text and the stacked trend chart (components 61 to 63); the stat tile, ranked findings strip and bar list are built (LOOK41).
- C19: use the shared slot timeline (component 77) for every jobs-over-time chart; the apps pass rows, bars and `nowMs` only (LOOK58).
- C49: build the Terminal, Download progress and weighted progress bar (components 82, 83, 16) into the shared wizard; every long-running step (install, update, runner add) passes `ProgressEvent` data (UX-88 to UX-90).
- LOOK84 (proposed, only if approved): build the layout, theme and mode model (UX-102 to UX-111), components 94 to 105, the rail menu and the extensions listed in CHANGES.md, all 16 layouts in one release (six were removed later, LOOK175) after the engine (owner decisions D148 to D162, LOOK86); plan in the LOOK84 handover.
- C54: build the Part 4 port parts (components 109 to 116) in `packages/ui` and use the new rules UX-112 to UX-118 and the new words; **ready to promote to v5 when RELEASE-106 lands** (LOOK127 builds the parts; the promotion is the owner's step, not LOOK126's).
- C331 to C340: build the Themes as CSS port (UX-120 to UX-122, component 139, the top bar, the pickers and the words): one frame for every layout, the layout CSS keyed on the root, the 13 view tabs, Layout and Colour scheme pickers (LOOK260 contracts; LOOK261 to LOOK265 build it; owner decisions D442, D458 to D461, D466 to D475).
