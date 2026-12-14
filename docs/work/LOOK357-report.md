# LOOK357 report (Release C, T1): Setup port, configuration tabs

Branch LOOK357-port-config. Base: main + LOOK352, LOOK354, LOOK355, LOOK356 (joined; generated docs rebuilt).

## Questions foreseen, with the default taken (no one can answer live)

1. Pool tab content: the snapshot's Pool tab has name, public repositories, job timeout, queue order, Mode, no My machines pane (LOOK337), no More section (LOOK325), Save starts the rename (LOOK324), Use default buttons (LOOK330). Default: port exactly those; the console's current My machines pane and More section go.
2. GitHub tab: D597 sub-tabs (People, CLI tokens, App key, Permissions) become open panes, no second tab row. Default: stack them as Panes in the order of the old tabs, nothing dropped.
3. Rename wizard address: /pool/shared/github/rename moves to /pool/configuration/github/rename. Default: moved, old one is Page not found.
4. Image detail and registry addresses (/pool/shared/images/:imageId, /pool/shared/registry*): Default: move under /pool/configuration/images/..., and the old /pool/shared/registry redirect routes (ImagesRedirect) are dropped (D551, D596 no redirects).
5. Cloud: /pool/shared/cloud is wired in screens/settings/routes.tsx. Default: re-wire at /pool/configuration/cloud; /settings/cloud keeps working as before.
6. Go: PoolShared is replaced by PoolGithub, PoolImages, PoolCloud. Default: no Go caller outside consolepath exists today; the tests list the new addresses.
7. D605: the parts-live-css test accepts --ds-size-row; the four CRSP471 rules use --ds-size-row. Default: do exactly that, the one owner-approved test change.
8. D610 deletions (BusySlots, LoadMeters, StatsPane, RunningHere, old default MachineBody with factsSection): delete only what has no user left; their own tests go with them and are listed.
9. D608/D612: repositories list loses its More section and Add a repository button. The add wizard route stays (reached from the empty-list line and the GitHub tab); default: keep the route, drop only the list entries.
10. D623, D624, D598, D599, D609: check what LOOK354/355/356 already did on the merged branch; do only what is still missing.
11. Words and docs: content.md, web-console spec, CHANGES.md are mine; apply the "For LOOK357" lists of #1019, #1018, #1020. #1021 and LOOK358 (no PR found yet) have no list: noted.
12. e2e specs: committed as spec files (latest rule in agent-common.md), run for the routes touched.
13. Prototype snap files are read only; nothing copied over the branch.

## Status (14 Dec 2026, rerun)
- Branch merged with origin/main (no code changes yet).
- BLOCKED before code: the owner decisions D596-D600 and D604-D612 (and D625, D629 text) are not in docs/project/content/look/decisions.json on origin/main (the file ends at D80), and no other remote branch holds them (searched every origin LOOK*, CRSP816-integration, CRSP590-work-notes). The Release C plan is also not in docs/ on any branch. The 13 defaults above come from the lost first run and cannot be checked against the decisions.
- Plan once the decisions are readable: port Pool tabs (item 1-2), moves of addresses (3-5), Go consolepath PoolGithub/PoolImages/PoolCloud (6), D605 --ds-size-row in parts-live-css.test.ts (7), delete RepositoriesList and its 51 part tests under D625 only (8-9), docs and change notes (11).
- Tests expected to change: parts-live-css.test.ts (D605); RepositoriesList and its org pools, owners, public repositories, sync part tests (D625); consolepath Go tests (new addresses). Any other failing test: report only (D629).

## Open decisions
(none yet)
