# diff-machines (CRSP511, pool port, branch CRSP511-pool cc917d78)

Route: prototype `machines` is the prototype's Setup > Machines (`/setup/machines`), not `/pool/machines` (the
wave 2 pairs compared the Pool > Machines tab by mistake; the prototype has no such screen). The pairs here are
`machines:/setup/machines`. Top-of-page difference (pair.sh), 1300 / 393: 22.8% / 21.1% (wave 2 against the wrong
route: 19.6% / 27.3%). The number is dominated by frame offsets (below), not by the page body.

Fixed in this port: pool size cards removed (prototype has none); Action column "Change the pool size ►"; chips with
counts; `crsp machine list` in the box; yellow "Add a machine ►"; the pool and system columns from the fixture
(8 CPU / 24 GiB ...); square chips and buttons.

Differences left:

1. State words. The prototype says Busy, "Busy · over its load budget", Taking jobs, Not taking jobs, Offline. The
   console says "Taking jobs", "not taking jobs" (lower case), "offline"; it has no busy or over-budget state, so
   rows 1 and 2 read "Taking jobs". Real: console words and data, not a fixture matter.
2. Chip counts: prototype Online 3; console Online 4 (the filter is `state = active`, which includes the offline
   machine). Finishing 0 and Not taking jobs 1 match.
3. Search: prototype has the label "Search machines" beside an empty box; the console has a placeholder inside the box.
4. Table column widths differ (prototype splits the name over two lines); the Action button wraps in the prototype.
5. Header "3 of 5 machines online" against "4 of 5": the console counts machines that take jobs (the fixture machine
   mac-mini-01 is "not taking jobs"); the shell header is not in this port.
6. Frame: left gutter 24 px against 16 px, Setup title 37 px against 44 px, sub-menu row spacing. Frame/Setup layout
   owners.
7. Page-level `crsp machine list` under the title overlaps the box top by a few pixels at 1300 (the box title sits
   on the line); the prototype leaves a gap.
