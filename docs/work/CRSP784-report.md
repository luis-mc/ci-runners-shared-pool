# CRSP784 report: RELEASE-134 CI fix

Cause (item 1): CRSP772 D367 made the phone menu the shared `PhoneMenu`, which draws the area's pages as a `scroll` tab row (one line, sideways). UX-68 and the guards navScroll/noScrollbar/tabEdges forbid a sideways row; main wrapped it. Fix: `PhoneMenu` gets `pagesScroll` (default true, unit test kept); the shell passes false, so the row wraps.
Item 3: packages internal/mirror not touched by RELEASE-134 (checked below); not ours.

Status: in progress.
