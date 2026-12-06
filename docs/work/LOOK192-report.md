READY

# LOOK192 (port plan P38): Setup tabs and routes

Base `origin/CRSP694-join2` (9c0a1261). Brief P38 as overridden by `waveD.md` and `setup-tabs.md` (owner choice D300: three Setup tabs, no hub page).

## Built
- `SetupLayout`: title, lead and the shared tab row, three tabs: Repositories `/setup/repositories`, Pool `/setup/pool`, Shared services `/setup/shared`. `shell/areas/setup.ts` carries the same three pages (rail menu, Radar and Prompt frames).
- `/setup` opens Repositories (first-run parameters keep the first-run page).
- Pool tab: machines table plus a pane with rows to Runners (`/setup/pool/runners`) and Sizes and backends (`/setup/pool/sizes`).
- Shared services tab: Cloud overflow, Image registry, Images and caches, GitHub App rows. New GitHub App page `/setup/shared/github` (App pane + pool name; rename at `/setup/shared/github/rename`).
- Every Setup route wired: add/turn-on/change/detail of repositories, machines add/detail/restart/ready, runners add/detail, sizes, images + detail, registry + budgets/mirror/image/replace, cloud (route stays in `settings/routes.tsx`).
- Removed addresses answer Not found, no redirects: `/setup/summary`, `/setup/machines...`, `/setup/runners...`, `/setup/images...`, `/setup/sizes`, `/setup/cloud`, `/setup/github`, `/setup/repos...`.
- All links in console, shared UI layouts and design scripts moved to the new addresses. Doctor's `serverLinks.ts` maps addresses the controller still sends to the new ones.
- Place bar (`placeOf`): `Setup > Pool > <machine>`; `machines` under Pool is not a step of its own.
- New page chunks (Images, Registry, GitHub App, Add a repository) load with the on-demand wizard chunk; first JavaScript stays under the 278 000 budget.
- Deleted (replaced by P34/P36 pages, unrouted): `SetupSummary`, `ImagesAndCaches`, `BuiltImages` and their tests.

## Owner questions followed (recommendation unless answered)
Q-S4 (first run keeps its page), Q-S8 and Q-X2 (`/setup/summary`, `/setup/machines` answer Not found).

## Decisions to check at the join
- The Turn on the pool wizard (pick several repositories, first run) needs its own address now that `/setup/repositories/add` is the Add a repository page (LOOK189, as the CRSP694 e2e patch expects): `/setup/repositories/turn-on`.
- The full runner list (filters, bulk delete) stays at `/setup/pool/runners`; `setup-tabs.md` names no address for it.
- Runner page is `/setup/pool/runners/:id` (the page reads a runner id, not machine + runner).
- Server-sent links (notification emails and tray, `apps/controller/cmd/crsp/notify_wiring.go`, Doctor `checks/repo.go`, `checks/capacity.go`) still use old addresses. Doctor's are mapped in the console. Notification links need a backend change (brief says no backend).

## Left to the join
Parity pairs, Radar every preset, Terminal and Bulletin, 16-layout smoke (browser cannot run here); the e2e specs: `docs/work/LOOK192-e2e.patch` (applies on top of `CRSP694-e2e.patch`; the old addresses in 33 spec files, no spec weakened).

## Tests
`pnpm --filter controller-console test` 160 files / 1360 tests pass (new `SetupTabs.test.tsx`: tabs, keyboard, three tab pages, GitHub App page, 11 removed addresses answer Not found); `packages/ui` 1326 pass; typecheck and eslint clean; `docs_check --strict` 0 errors 0 warnings.
