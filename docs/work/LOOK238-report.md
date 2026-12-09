# LOOK238: no breadcrumb on a top page of an area

Prototype (LOOK145-review-1207, b7dd322cf): a trail only on pages handed one by a detail page (run, job, Setup element pages, shared service pages). No area top page or tab has one.

Console: `placeOf` (apps/controller-console/src/shell/Shell.tsx) returns an empty trail for an area's own address, each tab of its menu, in-page tabs (history, issues, defaults, sizes, updates, audit) and help topics. CRSP770 `useNoCrumbs` removed.

Status: code + tests done; docs note, full test runs, gate pending.
