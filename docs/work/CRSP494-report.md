# CRSP494 report: fix the red release PR #628 (RELEASE-88)

Status: in progress.

## Done
- 2. oldPaths: Shell.test.tsx and mission.test.tsx fixtures use current addresses (/pool/queue, /doctor, /setup/machines, /setup/machines/add). Scan unchanged.
- 3. Settings.test: "offers only the registered layouts" expects the 16 `LAYOUT_SLUGS` in order; "changing the layout keeps the route and the theme" picks cards by name (Terminal: no call; Frames: `{layout: 'classic'}` saved), theme stays nord, Look stays on screen.
- 4. summary.test: the text `1 repository uses the pool.` did not change (same in SetupSummary.tsx on main and this branch; `git log -S` shows it last touched in RELEASE-75). The test read it synchronously while the repositories card could still be loading: a race under CI load. Now `findByText`. Proven: with the repositories reply delayed 30 ms the old line fails, the new one passes.
