# LOOK156 report
One place indicator (D301). Sub-pages render only `← Back to <parent>` (shared `Crumbs` in ui6.tsx; screens.tsx and pages5.tsx now use it). No `Area › Page` trail.
Place per layout (1300 px, Analytics > Suggestions): radar draws `❯ crsp Analytics /analytics/suggestions`; prompt draws `crsp › analytics › suggestions`; the other 14 (current, classic, neon, gates, tree, bulletin, phosphor, mission, pulse, pixel, sheet, ledger, greenhouse, poolmap) show the page name once in the page title (h1 "Suggestions").
Check: 16 layouts x 360/393/1300 x 3 sub-pages: exactly 1 Back link, 0 trails, no horizontal scroll, no page error: 0 failures. typecheck passes.
