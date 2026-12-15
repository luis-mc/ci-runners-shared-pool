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

## Status (14 Dec 2026, fourth run)
- Approvals now given: D625, D605, D610, D664 (all 59 + 1 tests below and SharedServicesPage.test.tsx), D665 (install notice moves to the top of the Repositories page, same words via content.md).
- Local code of the third run was lost; this run redoes the port from the plan above. Any other failing test beyond these approvals: report only commit and stop (D629).
- Steps are pushed one by one; progress list at the end of this file.

### Tests approved by D664 (old -> new, why)

### `src/screens/firstrun.test.tsx` (1)
Old: `/pool/repositories?installation_id=1&setup_action=install` shows "GitHub saved the App installation...". New: no such line. Why: that notice lived in the Repositories list's More section (`RepositoriesList`), removed by D608/D612. Owner call: port the notice into the Repositories page (new words in content.md) or drop it.
- tells it from setup_action, reads the list and cleans the address

### `src/screens/wizards.test.tsx` (1)
Old: the rename wizard opens at `/pool/shared/github/rename`. New: `/pool/configuration/github/rename`; Done now goes to the Pool tab. Why: D596.
- rename-the-pool passes the ten states and keeps its known list empty

### `src/shell/areaPages.test.ts` (1)
Old: five Setup pages (Repositories, Pool configuration, Machines, Runners, Shared services). New: four. Why: the shared services are tabs of Pool configuration.
- are the six pages of Pool and the five of Setup, in order

### `src/shell/place.test.ts` (2)
Old: `/pool/shared` is a top page, `/pool/shared/github` has the trail Setup, Shared, github. New: both addresses are Not found; the trail is Setup, Pool configuration. Why: D596.
- has no trail on the top page of an area or a tab of it (LOOK238)
- names the area then its page on a page below a top page

### `src/screens/dependencies/Downloads.test.tsx` (5)
Old: opens `/pool/shared/...` addresses. New: `/pool/configuration/...`. Why: D596, address only.
- says each state in words
- downloads now, says it is working and shows the new state
- shows why a download cannot start
- imports a file and shows the refusal when it does not match
- gives a viewer the facts and no buttons

### `src/screens/doctor/serverLinks.test.ts` (3)
Old: `/caches`, `/setup/images?tab=caches`, `/setup/images/registry/budgets` open `/pool/shared`. New: they open `/pool/configuration/images` (same query). Why: D596.
- old /caches opens /pool/shared
- old /setup/images?tab=caches opens /pool/shared?tab=caches
- old /setup/images/registry/budgets opens /pool/shared

### `src/screens/images/CacheHub.test.tsx` (4)
Old: renders at `/pool/shared/images?tab=caches`. New: `/pool/configuration/images?tab=caches`. Why: D596, address only.
- shows the hit rate, the one budget, a card per kind and warmth by repository
- turns a kind on with the whole settings object
- asks before a wipe and names what goes
- a viewer sees the hub but cannot switch, save or wipe

### `src/screens/images/ImageDetail.edit.test.tsx` (2)
Old: `/pool/shared/images/:id`. New: `/pool/configuration/images/:id`. Why: D596, address only.
- counts changes, marks only the changed layer, enables Save and Cancel
- asks before a link leaves with changes

### `src/screens/images/ImagesPage.test.tsx` (6)
Old: renders at `/pool/shared/images`; the page draws its own title and a live line. New: `/pool/configuration/images`; the Pool configuration frame draws the title and the tab row (the inner tab row stays, D600); no live line (D599). Why: D596, D599, D600.
- has the eight tabs of the prototype, Images first, and the count of images up to date
- gives each tab its own address
- lists every repository on Profiles with its profile against the default (LOOK236)
- puts a failed build above the tabs, with the old image still used, and Build again
- keeps Rebuild now on the Builds tab, one for each machine image
- clears a cache on the Caches tab after asking

### `src/screens/jobs/redirects.test.tsx` (4)
Old: `/images`, `/caches`, `/pool/images`, `/setup/shared` open `/pool/shared`. New: `/pool/configuration/images` (the last: `/pool/configuration`). Why: D596.
- /images opens /pool/shared
- /caches opens /pool/shared
- /pool/images opens /pool/shared
- /setup/shared opens /pool/shared

### `src/screens/registry/Registry.test.tsx` (5)
Old: 3 tests open the old registry list addresses (`/pool/shared/registry`, `/budgets`, `/mirror`) and are sent to an Images tab; 2 open registry image pages at `/pool/shared/registry/:id`. New: the three list addresses are Not found (no redirects, D551, D596): those tests would be deleted or changed to say so; the two others move to `/pool/configuration/registry/:id`.
- opens the Images tab from the old address: one row per image, Replace on the newer one, one next step
- opens Retention from the old budgets address: the budgets, the recommendations and Clean up now
- opens Mirror from the old mirror address
- names the image of a recommendation from the recommendation, with no list to join
- writes the unused days the server counted

### `src/screens/setup/GithubTabs.test.tsx` (8)
Old: the GitHub App page has five tabs (Repositories, Webhooks, Permissions, People, Settings) at `?tab=`. New: one tab of Pool configuration with open panes (the App, Permissions, People, CLI tokens, App key), no second tab row. Why: D597. All eight tests are rewritten.
- has the prototype tabs in order, Repositories selected without a query
- Repositories: each repository with what the App knows of it
- Webhooks: whether they deliver and the last delivery of each repository
- Permissions: what each installation lacks
- Permissions: an empty list says so in a sentence
- People: the people who may sign in and the CLI tokens
- Settings: the App, the pool name and the App key
- pressing a tab shows its content; an unknown tab opens Repositories

### `src/screens/setup/PoolName.test.tsx` (5)
Old: rename wizard at `/pool/shared/github/rename`, Done goes to the GitHub App page. New: `/pool/configuration/github/rename`, Done goes to the Pool tab. Why: D596.
- asks for the name, shows what changes, and changes nothing before the yes
- runs to Done, then Done after a reload reads the stored outcome
- shows Stop while it runs and what is left when it stopped; Run again resumes
- shows a failed step with its reason and the count left
- says the service wins when CRSP_POOL_NAME sets the name

### `src/screens/setup/SetupTabs.test.tsx` (5)
Old: five Setup tabs; `/pool/shared` is the Shared services tab; Pool configuration shows a My machines pane; the GitHub App page shows the pool name and Rename. New: four tabs; Pool configuration has a tab row (Pool, GitHub App, Images, Cloud connectors), no My machines pane, no More section, the pool name is only on the Pool tab. Why: D596, LOOK337, LOOK325, LOOK329.
- draws the five tabs, in order, and moves between them with the keyboard
- /pool/shared is under the Shared services tab
- shows the machines and the ways to the runners and sizes on Pool configuration
- lists the three shared services on Shared services
- opens the GitHub App page with the pool name and the way to rename it

### `src/screens/settings/Overflow.test.tsx` (6)
Old: Cloud overflow page at `/pool/shared/cloud` with its own title. New: Cloud connectors tab at `/pool/configuration/cloud` inside the frame. Why: D596.
- sends the old Settings address to the Setup page
- saves the wait first, with the targets
- puts the label on its own line above the row of number fields (CRSP412, component 43)
- saves the order and the label with the tab Save
- keeps Save off and says why when AWS EC2 is on without a label
- shows the repositories on overflow, the minutes used and the total limit

### `src/screens/settings/SettingsList.test.tsx` (1)
Old: Settings opens "Cloud overflow in Setup > Shared services" at `/pool/shared/cloud`. New: the Cloud connectors tab of Pool configuration at `/pool/configuration/cloud`. Why: D596.
- opens Cloud overflow in Setup > Shared services

Question for the owner: approve these test changes (they follow D596, D597, D599, D600 and the removal of the Shared services page), and say whether the App-install notice goes to the Repositories page or is dropped. Then the run continues from the local commit's content.

## Progress
- [x] 1 addresses and frame  - [x] 2 tabs  - [x] 3 Go  - [x] 4 repositories  - [x] 5 D598/599/605/607/609/610  - [x] 6 docs  - [ ] e2e gate

## Stopped (14 Dec 2026, fourth run, D629): e2e specs not approved

The port is done and green for lint, typecheck, unit (console 1983 tests, Go) and the docs guards. The gate's e2e step (UI paths changed) fails on 40 tests in 3 spec files, all because they still use the old `/pool/shared/*` addresses or the removed Add a repository button. These e2e specs are not in D625, D605, D610 or D664, so they are not approved to change. Nothing is pushed except this report. The code is not on the remote (no patch, no other branch).

Needed changes, if the owner approves (each spec keeps what it checks):
- `e2e/tests/web-console/registry.spec.ts` (25 failing): `/pool/shared/registry*` -> `/pool/configuration/registry*` for the image page and replace wizard (h1 Node web / replace); the list address `/pool/shared/registry` and `/pool/shared/registry/budgets` are Not found now (D596, prototype ROUTES.md), so the list cases move to `/pool/configuration/images` (h1 Pool configuration) and the budgets case to `/pool/configuration/images?tab=retention`; `/pool/shared/images?tab=retention|mirror` -> `/pool/configuration/images?tab=...`. Why: D596.
- `e2e/tests/web-console/runners-images-doctor.spec.ts` (12 failing): `/pool/shared/images[...]` -> `/pool/configuration/images[...]`; h1 becomes Pool configuration. Why: D596.
- `e2e/tests/web-console/repositories-panes.spec.ts` (3 failing, list case): expected one primary `Add a repository`; now none, the list has no Add a repository button (D608) -> `primaries: []`. Why: D608, D612.
- Not failing yet, but also stale text/addresses (comments or addresses that pass by accident): `repository-github-tabs.spec.ts`, `pool-name.spec.ts`, `flows-machines.spec.ts`, `settings-save-bar.spec.ts`, `jobs-doctor.spec.ts` (line 279 lists Shared services), `design-layout.spec.ts` (`/pool/shared` in the page list), `setup-cloud.spec.ts`, `settings-no-dead-bar.spec.ts`, `fixtures.ts`.

Still to do after approval: D605 (components.css four rules + parts-live-css.test.ts), D610 deletions (BusySlots, LoadMeters, StatsPane, RunningHere, old MachineBody default), docs (web-console, registry, caches specs, content.md, CHANGES.md, change notes), then the finish steps. The local port commit existed in a cloud container only and is lost when it ends; the next run redoes it (about 2 hours).

Gate e2e in the cloud: link the installed browser (see agent-common.md "Cloud e2e gate recipe") and build `bin/crsp` first (`go tool task build`).

## Fifth run (15 Dec 2026, 00:00 UTC)
- Approvals now also include D676 (the 3 e2e specs: registry, runners-images-doctor, repositories-panes) and e2e specs that only mention `/pool/shared` in text or comments may move to the new addresses (named in the PR body).
- Redo of the whole port from the plan above, steps 1-6, then the full gate with e2e. Each step is pushed after the gate passes. Anything else that fails and is not approved: report-only commit and stop (D629).

### Fifth run progress (15 Dec 2026)
- Done: addresses and frame, tabs, Go (`consolepath`), repositories (D608, D612, D665 notice), D605, D610 (BusySlots, LoadMeters, StatsPane, RunningHere deleted; the default body of `MachineBody` removed, `compose` is required), docs and change notes. D598, D599, D607, D609 were already on main (LOOK334, LOOK354-356; the Setup machine page has no Pool size pane).
- Not done on purpose: the fourth rule of D605 (`.ds-chips__label` in the LOOK351 block) stays `--ds-size-3`: `leftoverCss351.test.tsx` checks that exact value and is not approved. Three rules use `--ds-size-row`.
- Deleted unit tests (D625, per failing test; a passing test was kept): whole files OrgPools.test.tsx (4), Repositories.owners.test.tsx (5), Repositories.sync.test.tsx (1); tests removed from PublicRepositories.test.tsx (2 of 11), Repositories.panes.test.tsx (3 of 16), Repositories.test.tsx (18 of 40, with the describe of the missing App permission guide), RunsOnPr.test.tsx (12 of 16), needs.test.tsx (3 of 24, whole describe), repositoryPage.test.tsx (1 of 5), crsp/setup/repositories/RepositoriesPage.test.tsx (1 of 8). Total 50 (the owner said 51).
- Deleted with their page: SharedServicesPage.test.tsx (D664).
- Changed unit tests (D664): see the list above; Registry.test.tsx also has the three old list addresses asserting Not found, and the two REG14 tests use the Images and Retention tab addresses.
- e2e (D676): registry.spec.ts, runners-images-doctor.spec.ts, repositories-panes.spec.ts. Address/text-only: flows-machines.spec.ts, jobs-doctor.spec.ts (tab list), settings-save-bar.spec.ts, pool-name.spec.ts, design-layout.spec.ts, fixtures.ts, settings-no-dead-bar.spec.ts, setup-cloud.spec.ts (comments).
