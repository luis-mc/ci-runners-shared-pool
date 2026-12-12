# LOOK344 report (A4: tokens, themes, design-system next-version)

Status: work committed; final checks and PR body pending.

## Gate on the unchanged branch
PASS (setup, secret-scan, change-notes, guards, guards-ts, mock-handler-guard, guards-go). Other steps skipped, no package changed.

## Done
- tokens.css = snapshot (frame-wide 100%, state colours, Radar motion tokens, reduced motion). The colour part is generated: scripts/design/themes.ts now emits running, neutral, running-alt, problem-alt and the swatch-before-preview palette selector order, so `gen-themes.ts` reproduces the snapshot byte for byte (shape output / current.css unchanged).
- themeData.ts = snapshot (`running`, `stripe`, `mono`). themes.ts: scheme names without "Terminal" (LOOK287). lifecycleWords.ts and lifecycle.ts: identical to snapshot, nothing to port.
- components.css: LOOK338 Table rules in the LOOK344 marker block. The old Table block had no LOOK338 rule, so no old block was deleted; the rules override it by order.
- design-system next-version: CHANGES (LOOK296 to LOOK339 entries not in main, plus C-LOOK344), tokens.md (state colours, motion, frame width), content.md (Radar words, Run page, Pool tabs, Setup, machine, runner words), components.md (no breadcrumb). Feature note: features/web-console LOOK344.
