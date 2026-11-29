# CRSP436 report: website version E in apps/web

Branch CRSP436-website-diff-first, draft PR 532. Prototype reference head 376a7f8d (read only).

## Done
- Steps 2 to 7: files moved and pruned to version E; real routes with one HTML file per page and hydration; fonts and twelve themes (Terminal Dracula first, no flash); Download from the real release; release workflow uploads install.sh and install.ps1 (32 assets, in SHA256SUMS, attested); tests; spec, change note, docs_check green.
- Security page removed everywhere (owner, 29 Nov). No route, page, sitemap entry or link; the unused security block and type are not in apps/web. SECURITY.md is not touched. The vulnerability sentence reads as the coordinator's wording.
- Proof of match: visible text equals the prototype on home, download, /docs and a feature doc except the release values (version, dates, sizes, hashes). Screenshot sizes equal at all widths except home (-45 to -78 px) and download at 360 (-23 px): the prototype shows the hidden tab panels' spacing; to be reviewed by eye. Header has 3 items, bottom bar shows at 360 and 393 and not at 1300, no horizontal overflow, home parts have 41 px rule to title. The only scroller inside a page at 1300 is the docs left menu (scrollbar hidden). Scripts off: all wizard steps, all tabs, full checksums.
- Links: no internal link is broken except one anchor (below); no link to /security.
- apps/web vitest 20 passed; Playwright 53 passed (axe, layout, network, nojs, perf).

## Owner answers applied (D123 to D126)
- D123: guards scoped to the console (`appRoots`, `appPaths`), rule UX-101 and CHANGES entry added; no known list or threshold changed. The `data-style` workaround is gone: each style value is a class in the generated `site-values.css`. CRSP452 (website design system) not started.
- D124: spec keeps 50 kB, notes about 140 kB until CRSP453; build test caps at 170 kB.
- D125: `crsp login https://pool.lan:8460` kept. D126: noted in the spec. Both CLI spellings confirmed by the orchestrator.
- Height gaps explained: home is 61 px (1300) and 109 px (360) shorter only because the prototype page carries its review strip (every section has the same height). Download at 360 is 24 px shorter because the file name is shorter (1.2.3 against 0.1.39) and the command line wraps one line less. Meant differences, no port cause.
- Spacing measured: 56 px above and 40 px padding (41 px to the title) on every part at 360, 393 and 1300, equal to the prototype.

## Not met
- JavaScript about 140 kB gzipped against 50 kB (R6.1), tracked as CRSP453.
- scripts/ci/test_release_scripts.py: 13 failures on this Windows PC (bash paths), same as main.
- Not run: real-release build, Linux/macOS matrix.
