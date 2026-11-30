# CRSP453: website JavaScript to the 50 kB budget

Branch `CRSP453-site-js-trim`. You own apps/web (and its budget/test files), docs/features/<website feature>/spec.md.
- The public site (apps/web, deployed to crsp.luismc.net by Vercel) ships ~140 kB gzipped JavaScript. Spec R6.1 of the website feature says 50 kB. Owner (29 Nov): trim scripts to only what the page needs: tabs, pickers, theme switch, copy buttons.
- Measure first (build, gzip size of every JS file the home page loads). Find what weighs: framework runtime/hydration, unused shared @crsp/ui parts, icon sets, search index, etc.
- Preferred way: the pages are static; render them at build time and ship small islands (or plain scripts) for tabs, pickers, theme switch and copy only, instead of hydrating the whole tree. Keep the shared @crsp/ui look (CSS classes) identical; the page must look the same (screenshot compare before/after at 360, 393, 1300 px; attach numbers, not images).
- Keep every existing website CI check green (layout, axe, no-JavaScript test, network, headers, search, LCP). Add or tighten a size check that fails above 50 kB gzipped total first-load JS (never raise it).
- Report: before/after bytes per file, total.
