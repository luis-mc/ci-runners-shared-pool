# LOOK149 report (plan task P3: shared UI parts for the port)

Status: all parts built; PR into main stays draft.

| Part | Component | File |
|---|---|---|
| Freshness | 118 | Freshness.tsx (pushed first) |
| StateWord, JobRow, JobList, RunBlock | 119 | Jobs.tsx |
| HeaderNeedsCount, HeaderUpdate, ServiceBanner | 120 | HeaderParts.tsx |
| StepList | 121 | StepList.tsx |
| MarkdownLite | 122 | MarkdownLite.tsx |
| LogViewer | 123 | LogViewer.tsx |
| ManualSteps (+ ProblemRow extended) | 124, 114 | ManualSteps.tsx, ProblemRow.tsx |
| TrendRow | 125 | TrendRow.tsx |
| QuestionPanes | 126 | QuestionPanes.tsx |
| StatusRow, ProgressList, CodeDiff | 127 | StatusRow.tsx |
| MeterRow, FactGrid unknown marker | 128, 107 | MeterRow.tsx, FactGrid.tsx |
| RangeBar | 111 | already RangeControl (24 h, 7, 14, 30, 90 days); no new part |

Tests: `pnpm --filter @crsp/ui test` 142 files, 1417 tests; typecheck and eslint clean; `scripts/design` 13 files 248 tests; docs_check strict 0/0.
Not done: pixel parity at 393 and 1300 under Radar, Terminal, Bulletin (needs a browser harness and the P2 parity kit; the gallery test checks DOM, classes and CSS rules only).
