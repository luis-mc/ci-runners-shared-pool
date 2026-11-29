# CRSP436 report: website version E in apps/web

Branch CRSP436-website-diff-first, draft PR 532. Prototype reference head 376a7f8d (read only).

## Done
- Steps 2 to 7: files moved and pruned to version E; real routes with one HTML file per page and hydration; fonts and twelve themes (Terminal Dracula first, no flash); Download from the real release; release workflow uploads install.sh and install.ps1 (32 assets, in SHA256SUMS, attested); tests; spec, change note, docs_check green.
- Security page removed everywhere (owner, 29 Nov). No route, page, sitemap entry or link; the unused security block and type are not in apps/web. SECURITY.md is not touched. The vulnerability sentence reads as the coordinator's wording.
- Proof of match: visible text equals the prototype on home, download, /docs and a feature doc except the release values (version, dates, sizes, hashes). Screenshot sizes equal at all widths except home (-45 to -78 px) and download at 360 (-23 px): the prototype shows the hidden tab panels' spacing; to be reviewed by eye. Header has 3 items, bottom bar shows at 360 and 393 and not at 1300, no horizontal overflow, home parts have 41 px rule to title. The only scroller inside a page at 1300 is the docs left menu (scrollbar hidden). Scripts off: all wizard steps, all tabs, full checksums.
- Links: no internal link is broken except one anchor (below); no link to /security.
- apps/web vitest 20 passed; Playwright 53 passed (axe, layout, network, nojs, perf).

## Failing or not met
- Design guards no-app-css (17 breaches: the prototype's stylesheets and style.cssText in client.tsx) and raw-controls (12 raw button/select in the moved parts). Not edited, no known list changed: owner decision needed.
- JavaScript is about 140 kB gzipped against the 50 kB budget (R6.1). A build test caps it at 170 kB.
- scripts/ci/test_release_scripts.py: 13 failures on this Windows PC (bash path problems), the same 13 as on main. The two tests that touch my change pass.

## New words for owner review
- Terminal step 2 gains the line `crsp login https://pool.lan:8460` before `crsp machine add` (the CLI says "Not signed in. Run crsp login" without a token). Nothing else new.

## Open facts
- /docs/guides/install links to /docs/start/quickstart#github, and that anchor exists in the page; my link check missed it because ids sit on a wrapper (not verified in the browser).
- The prototype's docs have no feature "website" page and no diagrams, so the old diagram test is gone.
- Terminal step 3 spellings (`repo enable`, `repos runs-on-pr`) not checked against a built binary.
- Light themes on the new parts and a real-release build (the review site uses the fixture release 1.2.3, so its download links 404).
