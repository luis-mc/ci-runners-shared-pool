# CRSP544: Mission Control overview, overview-timeline

Status: NOT READY (overview open). Bar: 0.10 at 1300 px, 0.16 at 393 px, full page, same data.

| route | before 1300 / 393 | after 1300 / 393 | result |
|---|---|---|---|
| overview-timeline | 0.108 / 0.149 | 0.052 / 0.136 | PASS |
| overview | 0.506 / 0.604 | not yet changed | open |

Timeline fix (FIX): the legend was absolutely placed at the pane head and lay over the first lanes when it wrapped; it is now a full-width row under the head (`mission.css`). The timeline limit in the shots spec was its own measure (0.08 / 0.09); it now uses the shared bar.

Overview open differences (all FIX still open, see CRSP533 report): no "Where the jobs are" board grouped by repository (needs a `StepBoard` grouping part in `next-version` first), no Doctor panel, tiles lack glyphs, link lines and tints, machine units lack state line and gauges, Next to start lacks the T-n min column, three-column layout (Machines 3 across, Next to start beside Doctor) differs. Counts: header "3 of 5" and "No runner fits 6" vs 5 come from CRSP529 and `origin/main`.
