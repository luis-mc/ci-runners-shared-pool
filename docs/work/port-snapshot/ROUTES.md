# Route map: prototype snapshot 8f15638fd to the real console (LOOK322)

Source: `snap/console/screens/crsp/routes.tsx` (mounted in `snap/console/App.tsx` as `{crspRoutes}`), plus `settings/routes.tsx` (`pool/configuration/cloud`), `analytics/queueRoute.tsx` and `jobs`-style pages it lazy-loads. Release owner: A = shared UI parts and data layer (no visible route), B = Pool section, C = Setup section (D571: Setup is a third port from this same snapshot). Decision D551: new pages replace the old screens in the release that ships them and there are NO redirects; the snapshot's redirect routes are listed at the end and are not ported. Render slug = file name in `reference/<layout>/<width>/`.

Real console today (`apps/controller-console/src/App.tsx` + `screens/jobs/routes.tsx`): `/` Overview; `/setup/{summary,machines,runners,images,size,pool}` (SetupLayout tabs); `/setup/pool/turn-on`, `/setup/pool/:owner/:name`, `/setup/machines/{add,:id,:id/restart,:id/ready}`, `/setup/runners/{add,:id}`, `/setup/images/:imageId`, `/setup/images/registry/{budgets,mirror,:id,:id/replace}`; `/pool` (PoolSection index PoolOverview) with `/pool/{live,queue,jobs,machines}`; `/pool/runs/:runId`, `/pool/jobs/:id`, `/pool/machines/:machineId`; `/doctor`, `/notices`, `/help/*`, `/settings/*`, `/analytics/*`, `/config/apply`, `/update`.

## Release A: none

Release A adds `packages/ui` parts, the data layer and words; no route changes, nothing visible.

## Release B: Pool section

| Snapshot route | Page (snap/console/screens/...) | Render slug | Replaces in the real console |
| --- | --- | --- | --- |
| `/` and `/overview` | `crsp/overview/OverviewPage` | `overview` | `/` Overview (assumed B: the CRSP overview is the Pool home; owner to confirm) |
| `/repositories` | `crsp/pool/repositories/RepositoriesLivePage` | `repositories-live` | `/pool` PoolOverview (repository rows) |
| `/pool/timeline` (`?show=jobs`) | `crsp/pool/views/ShowPages` TimelinePage | `pool-timeline-runs`, `pool-timeline-jobs` | `/pool/live`, `/pool/jobs` (JobsTab) |
| `/pool/board` (`?show=jobs`) | ShowPages BoardPage | `pool-board-runs`, `pool-board-jobs` | `/pool/queue` (QueuePlan), `/pool/jobs` |
| `/pool/history` (`?show=jobs`) | ShowPages HistoryPage | `pool-history-runs`, `pool-history-jobs` | the history parts of `/pool/jobs` |
| `/pool/radar` | `crsp/pool/pictures/PoolPicturePage` RadarPage | `pool-radar` | `/pool/live` picture (PoolLive) |
| `/pool/map` | PoolPicturePage PoolMapPage | `pool-map` | `/pool/machines` map part (PoolMachines) |
| `/runs/:runId` (`?tab=info`, `?tab=flow`) | `crsp/pool/run/RunPage` | `run`, `run-info`, `run-flow` | `/pool/runs/:runId` |
| `/runs/:runId/jobs/:jobId` (`?tab=info`, `?step=N`) | RunPage with the job panel | `run-job`, `run-job-info` | `/pool/jobs/:id` |
| `/runs/checks/:sha` | `runs/ChecksPage` | `checks` | the checks page the old run page links to (check the real path when porting) |

The snapshot also mounts `/jobs/:id` (JobPage via OldAddress: finds the run and moves to `/runs/<run>?job=<id>`); it is a redirect and is not ported. `/pool/machines/:id` of the real console is Setup (release C) in the snapshot.

## Release C: Setup section (D571)

Every Setup address in the snapshot starts with `/pool`; `/pool` itself is the Setup Repositories page.

| Snapshot route | Page | Render slug | Replaces in the real console |
| --- | --- | --- | --- |
| `/pool` and `/pool/repositories` | `crsp/setup/repositories/RepositoriesPage` | `setup-repositories` | `/setup/pool` (RepositoriesList) |
| `/pool/repositories/:owner/:name` | RepositoryPage | `setup-repository` | `/setup/pool/:owner/:name` |
| `/pool/repositories/add` | AddRepositoryPage | `setup-repository-add` | the add-repository step of `/setup/pool` |
| `/pool/repositories/:owner/:name/remove` | RemoveRepositoryPage | `setup-repository-remove` | repository remove action of RepositoryDetail |
| `/pool/repositories/change` (`?to=on\|off\|repair`) | ChangePoolWizard | `setup-repositories-change` | pool change wizard |
| `/pool/repositories/turn-on` | TurnOnPoolPage | `setup-repositories-turn-on` | `/setup/pool/turn-on` |
| `/pool/configuration` | `crsp/setup/configuration/PoolConfigurationPage` (tab Pool) | `setup-configuration` | `/setup/size` (SizePage) and pool values of `/settings/*` |
| `/pool/configuration/sizes` | SizesPage | `setup-configuration-sizes` | `/setup/size` |
| `/pool/configuration/github` | GithubPage in PoolServiceFrame (tab GitHub App) | `setup-configuration-github` | GitHub App part of `/settings/repositories` / setup summary |
| `/pool/configuration/github/rename` | PoolRenamePage | `setup-configuration-github-rename` | rename-the-pool wizard |
| `/pool/configuration/images` (`?tab=images\|builds\|profiles\|caches\|mirror\|retention\|scans\|settings`) | ImagesPage in PoolServiceFrame (tab Images, 8 inner tabs) | `setup-images-<tab>` | `/setup/images` (ImagesAndCaches) |
| `/pool/configuration/images/:imageId` | `images/ImageDetail` | `setup-image` | `/setup/images/:imageId` |
| `/pool/configuration/cloud` | `settings/Overflow` CloudOverflowPage in PoolServiceFrame (tab Cloud connectors; routed in `settings/routes.tsx`) | `setup-configuration-cloud` | `/settings/*` cloud overflow setting |
| `/pool/configuration/registry/:id` | `registry/RegistryImagePage` | `setup-registry-image` | `/setup/images/registry/:id` |
| `/pool/configuration/registry/:id/replace` | RegistryReplacePage | `setup-registry-replace` | `/setup/images/registry/:id/replace` |
| `/pool/machines` | `crsp/setup/machines/MachinesPage` | `setup-machines` | `/setup/machines` (MachinesList), `/pool/machines` (PoolMachines) |
| `/pool/machines/defaults`, `/pool/machines/issues` | MachinesPage (filter variants) | `setup-machines-defaults`, `setup-machines-issues` | `/setup/machines` |
| `/pool/machines/add` | AddMachinePage | `setup-machines-add` | `/setup/machines/add` |
| `/pool/machines/:id` | MachinePage | `setup-machine` | `/setup/machines/:id`, `/pool/machines/:machineId` |
| `/pool/machines/:id/restart`, `/pool/machines/:id/ready` | MachineRestartPage, GetReadyPage | `setup-machine-restart`, `setup-machine-ready` | `/setup/machines/:id/restart`, `/setup/machines/:id/ready` |
| `/pool/runners` | `crsp/setup/runners/RunnersPage` | `setup-runners` | `/setup/runners` (RunnersList) |
| `/pool/runners/issues` | RunnersPage (filter variant) | `setup-runners-issues` | `/setup/runners` |
| `/pool/runners/add` | AddRunnersPage | `setup-runners-add` | `/setup/runners/add` |
| `/pool/runners/:id` | RunnerPage | `setup-runner` | `/setup/runners/:id` |
| (none) | the real `/setup/summary` has no page in the snapshot | | `/setup/summary` goes away in C (SetupSummary; owner to confirm) |

## Mounted by the snapshot shell, unchanged by the Pool and Setup port (no render, no release owner)

`/sign-in`, `/setup` (SetupEntry first-run page), `/update`, `/tray/link`, `/analytics/queue` and the analytics routes, doctor routes, `/settings`, `/settings/audit`, `/settings/:key`, `/settings/updates/review`, `/settings/updates/agent-installers/import`, `/config/apply`, help routes, `/notices`, `*` (NotFound). They ride the shared parts of release A; open question for the owner: whether each is re-checked in B or C.

## Redirects present in the snapshot, NOT ported (D551: no redirects)

`/repositories/history` to `/repositories`; `/runs`, `/runs/history`, `/jobs`, `/jobs/history`, `/jobs/issues` (OldViewRedirect to the Pool views); `/jobs/:id` and `/runs/:runId` via OldAddress; `/pool/configuration/registry`, `/registry/budgets`, `/registry/mirror` (ImagesRedirect to the Images tabs); `/settings/cloud`, `/settings/{memory,cpu,public,timeout,order}` (Navigate). Old real-console addresses (`/setup/*`, `/pool/live`, `/pool/queue`, `/pool/jobs`, `/pool/runs/:runId`, `/pool/jobs/:id`, `/pool/machines/:machineId`) answer Not found after the release that replaces them.

## Reference renders

`reference/<layout>/<width>/<slug>.{png,json}` for layouts current, radar, pixel, bulletin at 1300x900 and 393x852, from `checks/render-reference.mjs` with `?layout=<name>&t=<s>&pause=1` (t=184 for Pool timeline, board, history, repositories; t=300 for the rest). Ids used: run 8000001, job 9000034, repository luis-mc/ci-runners-shared-pool, machine and runner = first of their list, image img_m1_linux, registry image img_docsv4, checks sha = first link on the run page.
