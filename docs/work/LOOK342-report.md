# LOOK342 report (A2 picture parts)

Status: work pushed, gate run before final push.

Ported: PoolTree (updated to snapshot, hot/lit route, `info`; side pane kept for callers without `info`), RunFlow, RunJobsList, StateBoard, StateSwatch (new). JobGraph, Status, StateStrip, State: identical to snapshot, no change.
CSS: all in LOOK342 markers; old pooltree body/sidehead/gate blocks deleted and the pooltree part of the `.ds-stepboard, .ds-pooltree` font-size rule removed (moved in new form). `--ds-size-row`/`--ds-size-caption` written as `--ds-size-3`/`--ds-size-1` (same values) because parts-live-css test only accepts numbered steps; `.ds-state-board__link` has visited/hover/focus colour rules (link-frame test).
Not ported: status colours of `.ds-status`, `.ds-state-strip__part`, `.ds-jobgraph__node` running/off (`--ds-color-running`, `--ds-color-neutral`) and the running-stripe/failed-cross-hatch `::before` of jobgraph/status: tokens are LOOK344's; changing them now would recolour existing screens. The runflow/jobslist/board/swatch rules use those tokens and stay unstyled for those states until LOOK344 lands.
Radar orbit files: none imported by the pictures; not touched. API gaps: none.
