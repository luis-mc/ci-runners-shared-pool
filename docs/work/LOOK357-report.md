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

## Status (14 Dec 2026, third run)
- Decisions D596-D612, D625, D629 now arrive verbatim in the brief. The Release C plan is `docs/work/port-snapshot/ROUTES.md` and the prototype source `snap/console` on origin/LOOK317-port-snapshot (read only; nothing copied wholesale).
- Branch merged with origin/main (RELEASE-163, LOOK367), no conflicts.

## Plan (steps, each pushed)
1. Addresses: `/pool/shared/*` -> `/pool/configuration/{github,images,registry,cloud}`; `/pool/shared` and the old registry redirect routes are gone (D596, D551). Shared services page and its test go (the tabs replace it).
2. Pool configuration tab row (Pool, GitHub App, Images, Cloud connectors): `PoolServiceFrame`, `PoolHead`, words; Pool tab as the prototype (Save starts the rename, no My machines, no More); GitHub App tab as open panes (D597); Images keeps the inner tab row (D600); Cloud as a tab.
3. Go: `consolepath` PoolShared -> PoolGithub, PoolImages, PoolCloud.
4. Repositories list: drop More and Add a repository, empty list says GitHub App only (D608, D612); delete RepositoriesList and its parts tests (D625).
5. D598 machine page Docker disk and compact fields in the Save bar; D599 live data off Setup pages; D607 one text size; D609 budget hint; D605 --ds-size-row in parts-live-css; D610 delete BusySlots, LoadMeters, StatsPane, RunningHere, old MachineBody with tests.
6. Docs: web-console spec and others, change notes, rebuild generated docs.

## Tests expected to change
- parts-live-css.test.ts (D605).
- RepositoriesList part tests (org pools, owners, public repositories, sync; 51 tests, D625): files named in the PR body once deleted.
- Tests of BusySlots, LoadMeters, StatsPane, RunningHere, old MachineBody (D610).
- SharedServicesPage.test, address tests (consolepath, place, areaPages, serverLinks, oneBreadcrumb, Help, SetupTabs, GithubTabs, ImagesPage, Registry, Downloads, settings tests): the same expectations on the new addresses. These follow the address move (D596) and are the port itself; any other expectation that changes is listed here with old -> new and why before it is pushed (D629).

## Open decisions
(none)
