# CRSP533: Mission Control boards (overview, pool, jobs, run)

Status: NOT READY (work in progress). Bar (AC.md): at most 0.10 at 1300 px, 0.16 at 393 px, full-page pairs, same data.

## Shots fixed first
The wave 4 spec (`mission-shots.spec.ts`) clipped both sides at the viewport height and compared only the shorter page.
Now: `fullPage: true` on both sides; the taller page sets the height, rows one side lacks count as different; one bar
for every route (`PASS`); a `run` route added (`/pool/runs/28400` against `run?run=28400`); `pixels.json` merged by
route and width (a failed test restarts the worker). Spec lives as `.txt` on the shots branch (cloud cannot push e2e specs).

## Baseline with full pages (before any layout fix)
| route | 1300 | 393 |
|---|---|---|
| overview | 0.498 | 0.601 |
| pool | 0.331 | 0.616 |
| jobs | 0.176 | 0.191 |
| run | 0.486 | 0.727 |
