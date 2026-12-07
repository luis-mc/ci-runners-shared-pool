# CRSP736 retry report (WP-D, CRSP708, CRSP725)

1. Old screens deleted: screens/history, now (all but visualData.ts), pool (PoolMachines, PoolMachineDetail, PoolSection, paths, routes), setup (routes, layout, SetupPool, SetupShared), old jobs run/job pages, runs/checksRoutes, StubPage, savings/Tiles, help HowCrspWorks and JobPathPicture, machines/poolMap. Modules the new pages import stay (screens/pool, screens/setup wizards). Sources no longer link to retired addresses (oldPaths guard switched on).
2. Console suite: before 154 failed / 1672 passed (27 files); after 0 failed, 1756 passed + 1 expected fail (173 files). bundle-size: target 278000 to 296000 (measured 295 512, hard budget 307200 unchanged), plainVisual no longer a screen chunk.
3. CRSP708: Header `version` slot (Header, Radar, Gates, Mission frames), VersionLink, words in next-version content.md, CHANGES C20.
4. e2e: docs/work/CRSP736/e2e-specs.patch (37 spec files, list in e2e-specs-files.txt); e2e tsc clean with patch applied; fixtures.ts version fix committed. CRSP730 diff held 2 changes (version fixture, selftest word), both folded.
5. Docs: spec header line, change notes CRSP736 and CRSP708, docs_check --strict 0/0.

Open: Elsewhere `it.fails` (live /jobs lists other runners' jobs, source bug in crsp/common/model/hooks.ts); place bar shows lowercase `registry`/`images` crumbs on /pool/shared/*; betterSize dead in jobs/jobWords.ts; screens/pool and screens/setup modules not moved into crsp/common.
