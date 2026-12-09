# LOOK233 report: repository detail page parity (RELEASE-135)

## Plan
1. Base: origin/main + the repository-page tab part of CRSP772 (commit 14bf361b, repository files only, same bytes) so RELEASE-134 merges cleanly.
2. New head (title + one-line state, Needs you Problem table, Live line) and the prototype's Overview panes in new files.
3. Move old State grid, Why column, Needs you, Its runs, More into the tabs; keep Switch to crsp runners, Stop using pool, variables save.
4. Tests, docs, screenshots.

## Status
- [x] Step 0 toolchain
- [x] Tab part carried
- [ ] Head + Overview
- [ ] Tests
- [ ] Docs
- [ ] Screenshots / differences

## Status (final)
Screenshots of app (mock data, octo/app) and prototype (padevia) at 1300 and 393 px compared. Vitest console 1866 pass, scripts/design 250 pass, e2e repositories + ux-routes pass.

## Remaining differences from the prototype
- "crsp checks again every 10 seconds" reads 30 s in the app (real needs refresh interval, TIMING.needsReadMs).
- No Actions-settings permission check row and no "Allow Actions read" row action (LOOK234 adds row actions to the shared Problem table); stuck lines say "no runner".
- Live line is the PageHeader live mark (popover), not a separate line under the Needs you box.
- The Runners-tab needs table keeps its Why column.
- Rules tab has extra panes (rollout mode, "How its jobs are routed" facts, Stop using the pool) that the prototype keeps elsewhere.
- "Machines used" is derived from the repository's last 25 jobs.
- Primary button: Use pool (off pool) or Repair (on pool) on Overview, Save on Rules and Runners (UX-4).
