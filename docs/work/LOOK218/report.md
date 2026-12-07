# LOOK218 report

Branch `LOOK218-images-github-settings`, draft PR to `LOOK145-prototype-review`. Review prototype only (D328).

## Status
- [x] Step zero: setup, base = merged review of LOOK214-217 (patch review-1207), typecheck green.
- [x] 0 Table sideways scroll (Doctor 'To fix')
- [x] 1 D346 one Images page
- [x] 2 D347 GitHub App Repositories read-only
- [x] 3 D348 remove Update channel
- [x] 4 Settings parity map
- [x] 5 D349 TimePicker
- [x] Checks, screenshots

## 0. Table overflow (shared Table)

Cause: the row action column was capped at the token width (`max-inline-size: --ds-row-action-width[-wide]`, 12rem = 192 px for ProblemTable's wide column) while its button has `min-inline-size: max-content`. 'I did this, check again' is 200 px, so it spilled 16 px out of its cell: frame 1250/1234 at 1300 px, HScroll drew its bar and scrolling cut the first column. Reproduce: `/doctor?preset=now-queue` (Raspberry Pi 5 offline). At phone width the same happened in the `fold="lines"` row grid (+8 px), because the later `[data-wide]` rule beat the phone rules.

Fix (packages/ui components.css + Table.tsx, nothing per page): action column has a min width, no cap, so it widens to its widest button and all buttons share it; at phone, `fold="lines"` action is `max-content` and the `[data-wide]` variant is covered by the phone rules; in a non-one-line table a `grow` column wraps (`data-wrap`). Test added in parts.test.tsx. next-version components.md 15/57 + CHANGES.

Overflow check (`.ds-hscroll__box` and `.ds-table-frame` scrollWidth vs clientWidth, document too), after fix:

| Page | 1300 | 393 | 360 |
|---|---|---|---|
| /doctor (default and ?preset=now-queue) | ok (7 tables) | ok | ok |
| /pool/repositories | ok | ok | ok |
| /pool/machines | ok | ok | ok |
| /jobs, /jobs/history | ok | ok | ok |
| /pool/runners | ok | ok | ok |
| /pool/shared/images, /pool/shared/registry | ok | ok | ok |
| /pool/shared/github | ok (2 tables) | ok | ok |

Before the fix: /doctor?preset=now-queue 1250/1234 at 1300, 343/335 at 393, 310/302 at 360. No console errors on any of these routes.

## 1. D346 one Images page

- One page `ImagesScreen` (pages217.tsx) at /pool/shared/images, tabs Images, Builds, Profiles, Caches, Mirror, Retention, Scans, Settings. Downloads (offline packages) sit under Mirror (the owner's tab list has no Downloads tab).
- One data source: `images218.ts` joins the registry versions (registry217) with their builds (services217data). The build of an image (building now with step, failed, built when) is folded into the head version's row (Build column). Build data renamed to the registry names (linux-base, rust-cross, moobable/node22, finance/python312) so the same image has one name and one state everywhere; profiles renamed to match.
- Status line: `N of M images up to date · registry X of Y GB · caches X of Y GB · build running: … · pulling …`, computed from the same rows (up to date = head with no failed build, no build running, no update waiting).
- Notices: build failures (Build again) and registry needs (scan failed, critical, budget, Replace) each once above the tabs.
- /pool/shared/registry redirects to /pool/shared/images keeping `?tab=` (images, mirror, retention, scans, settings keep their ids) and other query params. Demo presets open /pool/shared/images.
- Shared services: one 'Images' row, its state and line from the same summary.
- Removed second implementations: `RegistryScreen` (services217 and the older setup8 one), `ImagesPageScreen`, setup6 `ImagesScreen`, setup8 `ImageFolds`/`ImageProblems`, elements9 `SharedScreen` (unused second Shared services list). 'Open Image registry' links removed (same page now).
- Table fit: Images tab merged 'Last pulled' into 'Pulls, 7 d' and lets Build/Pulls wrap; Size is secondary at phone. All tabs: no sideways scroll at 1300/393/360.
- Known shared limit (not changed): with `fold="lines"` at phone width, more than two cells on one line spill into implicit grid columns; pages keep at most three line-2 cells.

## 2. D347 GitHub App > Repositories, read-only

- Columns: Repository (links to Setup > Repositories > the repository), App can see it, Permissions, Last delivery, runs-on variables set. No pool switch, no policy line, no row detail, no Check action. A line above says pool on/off and rules live on the repository page.
- One source: Permissions comes from the one problem list (`usePoolProblems` + `problemsOn`, the same list Doctor and the repository page read). padevia now shows `missing: Actions read` on the GitHub App page, the same as the repository page's Needs you; after its fix both say ok. runs-on variables reads the pool off flag (`repoIsOff`) and the variables permission.
- Removed second implementation: `repoOn`, `setRepoPool`, `checked`, `checkRepo` (services217data), words Policy and policyText.
- Pool on/off (`RepoOffPane`) and the rules (`RepoRulesPane`: runner type, fork pull requests, labels, group, most jobs at once, priority) exist on the repository page (setup6 `RepoSetupScreen`); nothing to move.
- GitHub App > Settings had its own Public repositories switch with its own store (`gh.publicRepos`) next to the Pool configuration one: removed. Added there: Jobs arrive by (webhooks / polling), next to the App key (Rotate key, key last rotated).

## 3. D348 Update channel removed

`channel` def gone from store.ts SETTING_DEFS (Stable/Beta), the Update help topic sentence and both keyword lists. Grep: no `channel` left in the prototype.

## 4. Settings parity (live console -> prototype)

| Live console | Prototype home | Check |
|---|---|---|
| Pool > Memory | Setup > Machines > Default settings (`/pool/machines/defaults`) | present; `/settings/memory` redirects there; help links fixed |
| Pool > CPU | Setup > Machines > Default settings | present; `/settings/cpu` redirects there; help links fixed |
| Pool > Public repositories | Setup > Pool configuration > Pool | present (GitHub App duplicate removed) |
| You > Look | Settings > Appearance and sign-in | present |
| You > Stay signed in | Settings > Appearance and sign-in | present |
| System > Update window | Settings > Updates | present, From/Until with the new TimePicker |
| System > Notices | Settings > Notices and history | present |
| System > Keep job history | Settings > Notices and history | present |
| System > Users | Settings > Appearance and sign-in (Users, Viewers) | present |
| System > Sign-in address | Settings > Appearance and sign-in | present |
| System > Backups | Settings > Advanced | present; daily time now set with the TimePicker (At) |
| System > Config export | Settings > Advanced, Export config | present |
| System > Agent installers | Setup > Machines, Agent installers button -> Add a machine on Installer file (`/pool/configuration/machines/add?way=installer`) | added |
| System > Audit log | Settings > Notices and history, Audit log | present |
| Advanced > Job timeout | Setup > Pool configuration > Pool | present |
| Advanced > Log retention | Settings > Notices and history | present |
| Advanced > Queue order | Setup > Pool configuration > Pool | present |
| Advanced > Cloud overflow | Setup > Pool configuration > Mode (Only AWS / Mix with priority order and budgets) | present |
| Advanced > Network ports | Settings > Advanced | present |
| Advanced > Budgets | Setup > Pool configuration > Mode (AWS Monthly budget, GitHub paid limit, shown with Mix) | present |
| Advanced > CLI tokens | Settings > Advanced, CLI tokens end after | present |
| Advanced > Tray links | Settings > Advanced | present |
| Advanced > Webhooks | Setup > Shared services > GitHub App > Settings, Jobs arrive by (webhooks/polling); deliveries in the Webhooks tab | added the choice |
| Advanced > GitHub App key | GitHub App > Settings, Rotate key | present |
| Advanced > Metrics | Settings > Advanced, Metrics address | present |

Top of Settings: one line `Pool values live in Setup: Pool configuration, Machines > Default settings, Agent installers and GitHub App.` with links.

## 5. D349 TimePicker

- One part `apps/ci-run-prototype/src/timepicker218.tsx` + `.p-time` in proto.css (tokens only). Hours and Minutes columns, up arrow above and down below (shared Button, named Hour up / Minute down), hours 00-23 wrap, minutes 5-minute jumps wrap, a short list on press or focus, keys Up/Down/Home/End/digits/Enter/Space/Escape, group named `From, hours and minutes`.
- Used by: Settings > Update window (From, Until; step was 30, now 5), Settings > Backups (At, new), Images > Settings > Cleanup time (was a select of 8 times). The prototype no longer uses the @crsp/ui one-box TimePicker; the console is unchanged.
- Fix found while testing: `SettingLine` keyed its control by the saved value, so every save remounted it and focus was lost after one key; only typed fields (number, text) are keyed now. Click on a value that focus already opened no longer toggles it shut.
- Keyboard and mouse run (Playwright): Hour up 02->03, Minute down wraps 00->55, focus opens the list, Down x2 03->01, typing 2 3 -> 23, Up wraps 23->00, Escape closes, click opens, picking 35 sets and closes, Up on minutes 35->40. Cleanup time Minute up 03:00->03:05. No console errors.
- Fits one SettingRow line at 1300 (From and Until side by side); under 600 px each picker is its own line.
- next-version: components.md 36 "Two-column form (LOOK218)", content.md "Images, GitHub App and time words, LOOK218", CHANGES entry.

## Checks

- Prototype typecheck green. Shared UI unchanged since item 0 (28 tests passed then).
- Second implementations grep: no RegistryScreen, no repoOn/setRepoPool, no Update channel, no @crsp/ui TimePicker or `type="time"` in the prototype.
- Routes at 1300/393/360, no sideways scroll, no console errors: /doctor, /pool/shared/images (+ ?tab=settings), /pool/shared/registry (redirect), /pool/shared/github, /settings, /settings/updates, /pool/machines, /pool/machines/defaults, /pool/configuration/machines/add?way=installer, /pool/repositories, /pool/repositories/luis-mc/padevia, /pool/shared, /help.
- Screenshots in this folder: doctor-1300, images-1300, github-repositories-1300, settings-timepicker-1300, settings-timepicker-360, machines-installers-1300, machines-add-installer-1300.

## Left

- Shared `fold="lines"` limit at phone (more than 3 line-2 cells spill), noted in item 1; not changed.
- Hosted fallback stays on GitHub App > Settings; it overlaps Pool configuration > Mode (GitHub runners). Owner call whether it moves.
- Console port of the two-column TimePicker (component 36) waits for the console round.

## CI (head d7f34187)

- CI ok, website ok. dev-standards: the G1 failure (stale decisions.md) was this PR's. My local luismc-docs 2.32.1 was older than the CI pin 2.38.0 (`db9a623`). Fixed by regenerating with the pin.
- dev-standards still red on `scripts/design/action-bar.test.ts`. This is already on the base: `LOOK145-prototype-review` has 8 prototype primaries outside ActionBar and none in the known list, and LOOK215 and LOOK217 fail the same way. This branch adds none (7 left; setup8 7 to 4, analytics6 1 to 0). A draft comment is in `pr-comment-draft.md`. The fix belongs on the base and is the owner's call.
