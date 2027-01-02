# CRSP944 and CRSP964 prototype report

**READY** for the owner to look at. Screenshots are from head `25622455e`: 41 per width, no page error, no sideways overflow.

## Branches

- Prototype: `CRSP944-prototype-1207`, head `25622455e`. No pull request, no CI run.
- Notes: `CRSP944-work-notes` (this report and `shots/`).

## Differences from the brief

1. **Base is `review-1207`, not `main`.** The prototype app is not on `main`. `review-1207` has no common history with `main`, so never merge this branch into `main`.
2. **Branch name has `-1207`.** I first pushed `CRSP944-prototype` at the tip of `main` (`dfd39542`). The pre-push hook could not compare the two histories, so I did not force it. That branch holds nothing of this work; you can delete it.
3. **Unpushed earlier work is included.** The first commit applies `docs/work/CRSP929/prototype-source.patch` from `CRSP929-work-notes` (CRSP906, CRSP921, CRSP938) and fixes its 6 type errors (`ia11.ts`, `AddMachine.tsx`).
4. **A branch gate run on the `main`-based attempt failed** in `lint-ts`, `typecheck-ts` and `unit-ts` (`scripts/design/action-bar.test.ts`: 16 entries in the prototype snapshot that `main`'s guard scans). Nothing was added to a known list. The gate was not run on `review-1207`; its pre-push checks passed.
5. The gate script's own publish step tried to push a gate result and got HTTP 403. Nothing was published.

## How to reach every page (clicks only, from the start page)

- Machine: home, `GameRoomPC`; tabs Overview (WSL memory cap), About (disk block, VM fact, last boot), Settings (memory slider).
- VM fact "Yes": home, `Linux server`, About.
- Database: Pool, Repositories, then `build-server` (detected), `comics-organizer` (offered), `moobable` (on), `padevia` (detection wrong), `web-vercel` (no database needed).
- Turn on: Repositories, Turn on (`build-server`).
- Doctor: Doctor, the `comics-organizer` row.
- The Review bar has two selects, "WSL limit" and "Disk", to show each state. They are review controls, not product UI.

The click path of every screenshot is in `clicks.txt`. That covers the pages this work changed; a crawl of the whole app was not run.

## States and screenshots (`shots/<name>-<width>.png`, widths 1300, 393, 360)

| State | Name |
|---|---|
| WSL: no proposal, proposal waiting | `wsl-none`, `wsl-proposed` |
| approved and waiting for idle, applying, done | `wsl-approved_waiting`, `wsl-applying`, `wsl-done` |
| failed and restored, job arrived, approval expired, not now | `wsl-failed`, `wsl-job_arrived`, `wsl-expired`, `wsl-dismissed` |
| the same flow by pressing Approve | `wsl-click-approved`, `wsl-click-done` |
| proposal made by the memory slider | `m-settings-slider-moved`, `wsl-from-slider` |
| disk: fine, by repository, cache cleared | `disk-ok`, `disk-repos`, `disk-repos-cleared` |
| disk: low, work area full, unreadable | `disk-low`, `disk-home_full`, `disk-unknown`, `m-overview-disk-held` |
| VM fact and last boot | `m-about`, `m-linux-about` |
| database: detected, offered, on, wrong, not needed | `db-detected`, `db-offered`, `db-on`, `db-wrong`, `db-none` (`-page` = whole page) |
| database on the Turn on review | `db-review-detected`, `db-review-on` |
| Doctor | `doctor-db-offered`, `doctor-db-fixed`, `doctor-db-pass` |
| after the one click | `db-click-on`, `db-settings-fact` |

## New words

Listed in `docs/design-system/next-version/content.md` on the prototype branch, sections "Machine disk and WSL memory cap words, CRSP944" and "Database for jobs words, CRSP964", with a `CHANGES` entry. Sources: `words944.ts`, `jobDatabaseWords.ts`. Reused from content: "WSL memory cap", "Last boot", the drive line and "crsp cleans old images and caches by itself".

## Shared parts used

`Pane`, `Stack`, `Cluster`, `CardGrid`, `Table`, `FactGrid`, `Message`, `Button`, `StatusRow`, `StatusRows`, `ProgressList`, `Text`, `TextLink`, `Tabs`, `Slider`, `SelectField` (review bar only). No new part, no stylesheet, no `style=`.

One shared piece per concept: `WslMemoryPane`, `MachineDiskBlock` (and `diskHold` for the Overview line), `JobDatabase` (repository page and Turn on review).

## Design system check

- Version followed: `v4` plus `next-version`. Sections: `ux-rules`, `components`, `content`.
- CORE-1 to CORE-7: read; checked by eye for this work. UX-4, UX-10, UX-25, UX-38 apply (disabled reason, section gap, two-line table fold).
- Not run: the enforcement kit (DOM layout and no-app-CSS tests). Only a sideways-overflow check at the three widths.

## Port plan (real console, on `main`)

Console paths are under `apps/controller-console/src/screens/`.

| File | Needs |
|---|---|
| `crsp/setup/machines/MachinePage.tsx` (+test) | Overview: WSL pane and the disk hold line. About: disk block in place of the disk row. |
| new `crsp/setup/machines/WslMemoryPane.tsx` | The 9 states from the row 12b API, over the live stream (the prototype reads every 2 s). |
| new `crsp/setup/machines/MachineDiskBlock.tsx` | Row 4 numbers: groups with limits, Docker split, repositories, clear one cache. Takes over what `pool/machine/DisksPane.tsx` shows. |
| `crsp/setup/machines/MachineShare.tsx` (+`MachineShareWsl.test.tsx`) | The memory slider proposes a cap; it no longer says crsp writes `.wslconfig`. |
| `pool/machine/MachineFacts.tsx` | "Virtual machine" and "Last boot" in the short facts. |
| `repositories/RepositoryWizard.tsx`, `crsp/setup/repositories/RepositoryTabs.tsx`, new `repositories/JobDatabase.tsx` | The database part in the Review and on Overview. |
| `repositories/Repositories.tsx`, `PolicyTab.tsx`, `crsp/setup/repositories/repoWords.ts` | Drop the old `job_database` switch form in favour of the part; new fact words. |
| `doctor/fixClient.ts` | Fix action `job_database_on`. |
| `apps/controller/internal/needs/database.go`, `internal/dbuse` | Also detect `DATABASE_URL` and `PG*` in workflow env (today: `db.env` and `services:`). A detected `services: postgres` must no longer ask for a `crsp services-env` step. |
| `apps/controller/internal/hooks/jobdb.go`, `internal/jobcmd/dbenv.go`, `internal/agent/jobdb.go` | At job start append `DATABASE_URL` and the `PG*` variables to the job environment, with masks, so no `crsp db-env` step is needed. Do the same for container jobs. |
| API contract and `internal/api` | `job-database` read and set (state and evidence), Doctor check `db-<repo>`; `disk-use`, `wsl-cap` from CRSP976. |

The demo endpoints (`demo/proto/machineDisk.ts`, `jobDatabase.ts`) are stand-ins; none of them is in the contract.

## Not verified

- A crawl of every page of the prototype; only the click paths to the changed pages.
- The CRSP976 backend: the proposal shapes come from the design only.
- That a job-started hook can pass variables to the job's steps. Check this first in the CRSP964 port.
- A `services: postgres` job that connects to `localhost:5432` with its own password: the port must give that host, port and password, or the workflow still needs a change.
- "VM fact": the design row does not define it; I show whether the machine itself is a virtual machine and on what host.
- The sizes and limits are demo numbers.
- Keyboard use and screen readers.
- Known before this work: the Repositories page logs a React "p inside p" warning.
