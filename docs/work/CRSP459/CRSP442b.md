# CRSP442 way 2: load Analytics, Insights and Settings on demand (owner decision D209, 30 Nov)

Branch `CRSP442-lazy-screens` from origin/main. You own apps/controller-console (router, vite config), perf-budgets.json (never raise) and docs/features/web-console/spec.md.
- Today one bundle: 302,068 B gzipped first JavaScript (bundle-size.test.ts), budget 307,200 B. Way 1 (trim) did not reach the 270,000 B target (PR #549 report).
- Owner approved changing R6.14: the first JavaScript is one bundle for every screen except Analytics, Insights and Settings, which each load on demand as one chunk with the shared Suspense fallback from @crsp/ui (no hand-made loader).
- Change R6.14 in the spec with a change note (`--task CRSP442`). Keep perf-budgets.json's number; make bundle-size.test.ts measure the first JavaScript only (entry + its static imports) and assert <= 270,000 B, and each lazy chunk under a stated cap.
- e2e: opening each of the three screens directly by URL and by navigation works, shows the shared loading state then the screen; DOM layout at 360, 393, 1300 px on those screens; 1 s page budget check stays green.
- Report the new first-JS number and each chunk's size.
