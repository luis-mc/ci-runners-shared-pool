# CRSP494 report: fix the red release PR #628 (RELEASE-88)

Status: in progress.

## Done
- 2. oldPaths: Shell.test.tsx and mission.test.tsx fixtures use current addresses (/pool/queue, /doctor, /setup/machines, /setup/machines/add). Scan unchanged.
- 3. Settings.test: "offers only the registered layouts" expects the 16 `LAYOUT_SLUGS` in order; "changing the layout keeps the route and the theme" picks cards by name (Terminal: no call; Frames: `{layout: 'classic'}` saved), theme stays nord, Look stays on screen.
- 4. summary.test: the text `1 repository uses the pool.` did not change (same in SetupSummary.tsx on main and this branch; `git log -S` shows it last touched in RELEASE-75). The test read it synchronously while the repositories card could still be loading: a race under CI load. Now `findByText`. Proven: with the repositories reply delayed 30 ms the old line fails, the new one passes.
- 5a. Keyboard walk: the Layout picker held Up and Down for itself and stopped at the last card, so the walk on /settings/themes (and the old addresses /settings/appearance and /settings/console, which still exist as redirects to the Look tab) never left the picker. The picker now handles Left, Right, Home and End only; Up and Down are the page walk (every card is a stop). Unit test in LookSettings.test.tsx fails before, passes after. components.md 94 and CHANGES updated.
- 5b. wordBroken: "function-key" in the Phosphor card line broke at its hyphen at 1300 px. Reworded to "a legend of function keys" in LookSettings.tsx and content.md (next-version) with a CHANGES entry.
