# CRSP788: loading bar draws nothing in the Terminal look

Release: RELEASE-139. Branch CRSP788-loading-bar-width, draft PR to main.

## Cause
`.ds-state` is a grid with `justify-items: start`. The loading part puts `.ds-progress` in it, so the bar shrinks to
its content. In the Terminal look the cells are `flex: 1 1 0` with `inline-size: auto`, so they have no content width
and the bar is about 38 px wide with 0 px cells.

## Plan
1. Fix in packages/ui components.css: the progress bar of a state stretches to the state's width.
2. Check every layout (current, bulletin, mission, neon, phosphor, pixel, prompt, radar, sheet, gates, terminal).
3. Unit test: loading bar cells have non-zero width in the Terminal look.
4. next-version doc + CHANGES entry, change note.

## Status
- [x] branch, report
