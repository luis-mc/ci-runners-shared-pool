# LOOK146 plan: port every prototype page to the console (round 1 port)

Source of truth: `origin/LOOK145-prototype-review` at `073bf500`, `apps/ci-run-prototype/src`. Console: main `6c616455` (v0.1.67). Gaps per page: `gap.md`. Owner decisions needed: `questions.md` (each task names the question it waits on; until answered, the brief follows the recommendation).

Replaces the unbuilt part of the 04 Dec plan (LOOK125 T17-T23: Analytics, Doctor, Setup). RELEASE-106/107 work (shared parts, parity harness, route split, contract stubs, audit sentences, analytics range API, Settings/Audit/Help) is kept and built on.

## Rules for the whole plan

- **Order:** contract and shared parts first (Release 1), then all backend (Release 2), then one area per release, each area switching whole: the area's page tasks build beside the old pages, and one **switch task** (the last task of the release) wires routes and nav and deletes the old pages. Nothing visible changes before the switch task joins.
- **One owner per file.** No two tasks own one file. Exceptions, all append-only and merged at the join: `docs/design-system/next-version/content.md`, `.../components.md`, `.../CHANGES.md`, `docs/features/<feature>/spec.md` (each task edits only its own section), and the `changes/` notes (one file per task by `docs_fold.py note`). Generated files are written only by the task that owns their source (`openapi.yaml` -> P1 only).
- **E2E specs and e2e fixtures** (`e2e/tests/web-console/*`) are never committed by a cloud agent (the gate refuses them); each task gives its spec and fixture diffs in the PR body, and the orchestrator applies them at the join in task order. "E2E" below lists what a task changes.
- **Contract freeze after P1.** Backend tasks implement the endpoints P1 declared (501 stubs). A backend task that finds it needs another field stops and reports it; it does not edit `openapi.yaml`. Its contract tests go in its own `internal/api/contract_p<n>_test.go`.
- **CRSP672** (in flight, PR #806) renames Setup routes to `/setup/repos`, `/setup/repos/add`, `/setup/repos/<owner>/<repo>`, `/setup/sizes`. No task redoes it; Release 8 starts only after CRSP672 is on main.
- **Addresses** (prototype review addresses mapped to real ones): Now `/pool/now`, History `/pool/history`, visual `/pool/<layout visual path>`, Machines `/pool/machines`, machine `/pool/machines/:machineId`, run `/pool/now/runs/:runId` (GitHub run id, `?attempt=`), job `/pool/now/jobs/:jobId` (crsp job id), commit checks `/pool/now/checks/:sha`, notices `/notices`, run failures `/analytics/failures`, queue analysis `/analytics/queue` (Q-X4), cloud overflow `/setup/cloud`.
- **Acceptance for every UI task** (port-common.md owner rule): parity pairs from the P2 harness, prototype vs console, same page and preset, at 1300 and 393 px, Radar for every preset of the page, Terminal and Bulletin at the default preset, 16-layout smoke at 1300; a per-detail difference list in the PR body that is empty, or whose every line is an owner question; AGENTS.md design-system checklist filled; no app CSS, no `style=`; no growth of `ux-fixme.ts` or `scripts/design/*.known.json`; every changed e2e assertion names the prototype detail it checks; never weaken a spec. Backend tasks: Go tests (`go test -race` on touched packages) and a contract test per endpoint.
- **Sizes:** S about 2 h of agent time, M about half a day, L a day (split before launch if an agent reports more).

## Releases

| # | Release (number given at join) | Tasks | Count | Visible change |
|---|---|---|---|---|
| 1 | Contract and shared parts | P1-P4 | 4 | none |
| 2 | Backend for the port | P5-P11 | 7 | none (API only) |
| 3 | Now area: nav, header, Now, History, visual, commit checks | P12-P16 | 5 | Overview and Pool tabs go; Now area arrives |
| 4 | Machines: table and machine page | P17-P18 | 2 | Pool > Machines |
| 5 | Run and job pages | P19-P22 | 4 | run, job, notices |
| 6 | Doctor | P23-P25 | 3 | Doctor "Fix it first" |
| 7 | Analytics | P26-P31 | 6 | Analytics landing and sub-pages |
| 8 | Setup (after CRSP672) | P32-P38 | 7 | Setup hub and pages |
| 9 | Settings, Audit, Help, template retirement | P39-P41 | 3 | small word and value fixes; old layout templates gone |
| | **Total** | | **41** | |

Releases 2 and 3 can overlap: Release 3's P12-P15 may start once Release 1 is on main, since they read the frozen contract (501 answers show their empty or error states); P16 waits for Release 2.

## Tasks

Format: ID, title, size; files it owns; backend; depends on; e2e it changes; parity pages. Full brief: `briefs/P<n>.md`.

### Release 1: contract and shared parts

**P1 Contract for the whole port + 501 stubs** (L). Owns `packages/contract/openapi.yaml`, `packages/contract/ts/generated/*`, `apps/controller/internal/api/gen/*`, `apps/controller/internal/api/authz.go` (role per new operation), new stub files `apps/controller/internal/api/stubs_p5.go` ... `stubs_p11.go` (one per backend task, handed to that task), `contract_test.go`, `route_coverage_test.go`. Declares every endpoint and field listed under P5-P11 with 501 stubs. Depends: none. E2E: none. Parity: none.

**P2 Parity harness to LOOK145** (M). Owns `scripts/design/parity/*` (presets, run, report, dump). Pins the prototype to `origin/LOOK145-prototype-review@073bf500`; adds pages Now, History, visual (per layout), Machines, machine, run (runfail, runlive, runwait, runok), job, checks, notices, failures, cloud, analytics tests/guardrails rows; maps prototype review addresses (`/pool/runs7/...`) to console addresses. Regenerates proto data dumps (fixture diff in PR body). Depends: none. E2E: `parity.spec.ts`, `proto-data*.ts|json` (PR body).

**P3 Shared UI parts for the port** (L). Owns new `packages/ui/src/components/{RunBlock,JobRow,StateWord,Freshness,HeaderUpdate,HeaderNeedsCount,ServiceBanner,LogViewer,StepList,MarkdownLite,ProblemRow(extend),ManualSteps,RangeBar,QuestionPanes,TrendRow,StatusRow,ProgressList,CodeDiff,FactGrid(extend),MeterRow}.tsx` + tests, `packages/ui/src/index.ts`, `packages/ui/src/components.css`, next-version `components.md` entries. Each part replaces a prototype `p-*` class (`proto.css`: p-run, p-job, p-jobs, p-fresh, p-log, p-step(s), p-prob, p-range, p-trend, p-row, p-sub, p-flow, p-meters, p-tiles, p-moments, p-errline, p-fold-line, p-machine-line/-list, p-result) or a `ui6.tsx`/`parts.tsx` piece. Check existing parts first (RowList, TrendBars, InlineConfirm, FoldedChecks, PaneColumns, Breadcrumbs, Pane, Live, Table, Meter) and extend instead of copying. Depends: none. E2E: none (unit + citation tests).

**P4 Layout visuals** (L). Owns new `packages/ui/src/layouts/visuals.ts` (slug -> {name, path, Visual}), new `packages/ui/src/layouts/<slug>/visual.tsx` for each of the 16 layouts (port `visuals/*.tsx`), `packages/ui/package.json` exports entry `./visuals`, their tests. Does not touch `registry.ts`. Depends: P3 (Freshness). E2E: none (unit); P14 adds the page spec.

### Release 2: backend (API only, no console change)

**P5 Runs and jobs data, History search** (L). Owns `internal/jobsdata`, `internal/history`, `internal/hooks` (webhook ingest of `display_title`, `actor.login`, PR title, step events), `internal/api/handlers_jobs.go`, `handlers_jobs_export.go`, `handlers_runs.go`, `handlers_live.go`, `jobs_mapping.go`, `stubs_p5.go`. Serves: Job `run_title`, `actor`, `pull_request_title`, `step_current`, `steps_total`, `failed_step`; RunItem `title`, `actor`, `failed_step` per job; LiveEvent `source` (runner|github); wait reasons `fork_approval`, `reviewer`, `concurrency`; `q` and `label` on listJobs/exportJobs; `by=result|day` on job groups; `GET /runs/{runId}/annotations`, `GET /runs/{runId}/artifacts` (+ download link). Depends: P1. Q-R2 (permissions).

**P6 Job log service** (L). Owns new `internal/joblog` (fetch GitHub job log, split by step, classify error/warning lines, redact with `internal/redact`, cache), `internal/api/handlers_joblog.go`, `stubs_p6.go`. Serves `GET /jobs/{jobId}/log` (steps, lines, `?step=`, `available=false` while running per Q-X6 option b). Depends: P1. Q-X6.

**P7 Run actions, commit checks, run notices** (M-L). Owns `internal/runctl`, `internal/github` REST additions (rerun all/failed, enable debug logging, force cancel, check-runs per sha, required checks), `internal/api/handlers_runcontrol.go`, `handlers_commit.go`, `internal/notify` (events `run.failed`, `run.recovered`), `handlers_notify.go`, `stubs_p7.go`. Serves `POST /runs/{runId}/rerun` {scope, debug}, `debug` on rerunJob, `POST /runs/{runId}/force-cancel`, `RerunResult.attempt`, `GET /commits/{sha}/checks`. Depends: P1. Q-R2, Q-R4.

**P8 Machine list fields and machine actions** (M). Owns `internal/machines`, `internal/machinehealth`, `internal/recovery`, `internal/cpucap`, `internal/api/handlers_machines.go`, `handlers_machinehealth.go`, `stubs_p8.go`. Serves Machine `agent_version`, `last_seen_at`, `worst_disk_used_pct`, `problem{kind,reason}`, `state_since`, `state_reason`, `os_label`, `hardware`, limits `wait_for_hook_seconds`, `cpu_cap_in_use`, `paused_until`, `runner_limit`; actions `POST /machines/{id}/drain/extend` (Wait longer), `POST /machines/{id}/reach` (Try to reach it again). Depends: P1. Q-M5, Q-M8.

**P9 Analytics data** (L). Owns `internal/insights`, `internal/forecast`, `internal/api/handlers_insights.go`, `handlers_jobstats.go`, `jobs_forecast.go`, `stubs_p9.go`. Serves `group=os_arch` on getWaitSplit; `GET /insights/workflow-failures?days`; DayStat `flaky`, `cpu_pct`, `mem_pct`, `jobs_forecast`; JobStats `forecast_next`; `GET /insights/elsewhere?days`; GuardrailState `breaks`, `breaks_by_week`; TestInsight `copies`, `files`; findings `state=hidden` + `POST /insights/findings/{id}/unhide`. Depends: P1.

**P10 Doctor gaps** (M). Owns `internal/doctor/fixes/*`, `cmd/crsp/doctorfix_wiring.go`, `internal/audit/words.go`, agent capability report (`internal/agent/machine_report.go`), `stubs_p10.go`. Adds `send_test_webhook` fix and `github.webhook` decoration; no `start_engine` on Windows Docker Desktop (capability false, manual first); disk manual words; fix audit sentence names the machine. Depends: P1. Q-D1..D4.

**P11 Setup data** (M). Owns `internal/settings` (overflow `overflow_after_minutes`), `internal/repos` (`fallback_mode` follow|never|allow, `checked_at`, `pool_off_at`, `archived`, stored runs-on PR phase), `internal/joinfile` (`JoinCode.progress.runners`), `internal/sizelabel` (`good_for` per class), `internal/api/handlers_repos.go`, `handlers_runnerclasses.go`, `handlers_joinfile.go`, `stubs_p11.go`. Depends: P1. Q-S2, Q-S3.

### Release 3: Now area (switches whole in P16)

**P12 Now page** (L). Owns new `apps/controller-console/src/screens/now/{NowPage,NowIdle,NowMachinesFold,nowData,nowWords}.tsx|ts` + tests, `screens/now/nowRoutes.tsx` (exports the route element, wired by P16). Idle state, three tiles, run blocks of job rows (RunBlock/JobRow), "Failed, last 15 min", "Finished" list, folded Machines pane. Depends: P3, P5 (fields; empty until Release 2). E2E: new `now.spec.ts`; `pool-timeline.spec.ts`, `ux-queue-rows.spec.ts`, `ux-jobs-rows.spec.ts`, `queue-fixtures.ts`. Parity: Now, all presets.

**P13 History page** (M). Owns new `screens/history/{HistoryPage,historyWords,historyCsv,historyRoutes}.tsx|ts` + tests. Search, group by result/day, result filter, "show more" paging (Q-N7), CSV export, freshness line. Depends: P3, P5. E2E: `pool-jobs.spec.ts`, `exports-stop.spec.ts`, `ux-table-cells.spec.ts`, `table-fit-fixtures.ts`. Parity: History.

**P14 Visual page** (S). Owns new `screens/now/VisualPage.tsx`, `screens/now/visualRoutes.tsx` + test; adapts live data to the P4 visual props. Depends: P4. E2E: new `visual.spec.ts` (16-layout smoke). Parity: visual for every layout.

**P15 Commit checks page** (M). Owns new `screens/runs/{ChecksPage,checksWords,checksRoutes}.tsx|ts` + tests. Depends: P3, P7. E2E: new `ux-checks-page.spec.ts`. Parity: checks preset.

**P16 Nav, header and Now switch** (L). Owns `App.tsx`, `shell/Shell.tsx`, `shell/areas/pool.ts` (label "Now", pages Now, History, visual, Machines), `shell/areas/overview.ts` (delete), `shell/areaPages.ts`, `shell/shortcuts.ts`, `shell/NeedsCount.tsx`, `shell/UpdateBannerHost.tsx`, `shell/UpdateBannerView.tsx`, `shell/RunnerProblems.tsx`, `shell/PoolReady.ts`, `shell/attention.ts`, new `screens/pool/routes.tsx` and `screens/pool/paths.ts` (runPath, jobPath, checksPath, machinePath), `screens/jobs/routes.tsx` (delete; RunPage/JobPage move to `/pool/now/runs/:runId`, `/pool/now/jobs/:jobId` unchanged in content), `screens/pool/PoolSection.tsx`, `screens/pool/{QueuePlan,queueWords}.tsx|ts` (kept, moved address), new `screens/analytics/queueRoute.tsx` (Queue analysis at `/analytics/queue`, Q-X4); deletes `screens/overview/*`, `screens/pool/{PoolOverview,PoolLive,OverviewState,useOverview}.tsx|ts`, the `/pool/jobs`, `/pool/live`, `/pool/queue` routes; moves Overview leftovers per Q-X3; every `to=` link to old pool addresses. Header: status line, update line (Q-N8), Needs you count to `/doctor` in all layouts, service banner "Start it". Depends: P12-P15 joined, Release 2. E2E: `routes.ts`, `ux-routes.spec.ts`, `deep-link.spec.ts`, `keyboard.spec.ts`, `ux-keyboard.spec.ts`, `a11y.spec.ts`, `console-review.spec.ts`, `pool-setup-row-links.spec.ts`, `notifications.spec.ts`, `updates-lifecycle.spec.ts`, `update-window-time.spec.ts`, `offline-internet.spec.ts`, `perf.spec.ts`. Parity: header on every page; nav at 1300 and 393.

### Release 4: Machines

**P17 Machines table** (M). Owns `screens/pool/PoolMachines.tsx`, `screens/pool/machineHealth.ts`, new `screens/pool/machineProblems.ts` + tests; deletes `PoolMachineCard.tsx`. Sortable table, problems first, "needs a look" lines, row opens the machine. Depends: P8. E2E: `pool-machines.spec.ts`, `machines-panes.spec.ts`. Parity: Machines, presets offline, draining, disk.

**P18 Machine page** (L). Owns `screens/pool/PoolMachineDetail.tsx`, new `screens/pool/machine/{MachineHead,NeedsALook,LoadMeters,RunningHere,RunnerLines,DisksPane,MachineFacts,BusySlots}.tsx`, `screens/pool/MachineStats.tsx`, `MachineTimeline.tsx`, `SlotTimeline.tsx`, `runnerBoards.ts` (delete if Q-M3 yes). Links "Manage <machine>" to Setup; no actions on this page (Q-M6). Depends: P17, P8. E2E: `pool-machines.spec.ts` (detail cases, after P17's), `pool-timeline.spec.ts`. Parity: machine page, presets offline, docker, disk, draining.

### Release 5: run and job pages

**P19 Re-run and Stop dialogs** (M). Owns new `screens/runs/{RerunDialog,StopDialog,runActions}.tsx|ts` + tests; uses `GrantGuide` for `needs_permission`. Depends: P7, P3. E2E: in P20's spec cases.

**P20 Run page** (L). Owns `screens/jobs/RunPage.tsx`, `RunJobs.tsx`, `RunRows.tsx`, `runViews.ts`, `runList.ts`, `runBasis.ts`, `words.ts`, `RunBoard.tsx` and `RunBoardTemplated.tsx` (delete per Q-R6). Failure first, "What went wrong", jobs list, annotations, artifacts, facts, Re-run / Stop in the action bar, link to checks. Depends: P19, P5, P15. E2E: `ux-run-page.spec.ts`, `run-page-fixture.ts`. Parity: run presets runfail, runlive, runwait, runok.

**P21 Job page and log viewer** (L). Owns `screens/jobs/JobPage.tsx`, `DebugCard.tsx`, `screens/liveLog.ts`, new `screens/jobs/{JobLog,JobResources,WhyItWaits,jobWords}.tsx|ts`. Step list, failure-first log, search, line links, "log ready when the job ends" (Q-X6), why it waits (7 reasons + next action). Depends: P19, P6, P5. E2E: `ux-run-page.spec.ts` (job cases, after P20's), `jobs-doctor.spec.ts` job cases. Parity: job page, same presets.

**P22 Run notices** (S). Owns `screens/notices/Notices.tsx`, `screens/settings/Notifications.tsx` (event picker adds run failed / run recovered). Depends: P7. E2E: `notifications.spec.ts` (after P16's). Parity: notices.

### Release 6: Doctor

**P23 Doctor page "Fix it first"** (L). Owns `screens/doctor/Doctor.tsx`, new `screens/doctor/{FixIt,ManualFold,DoctorChecks,fixClient}.tsx|ts`, `TopFinding.tsx`, `serverLinks.ts`, `shell/AutoDoctor.ts`. One "Needs you" list of ProblemRows; "Fix it" per finding (resume_machine, restart_agent, reconnect_via_peer, start_engine, clean_disk, send_test_webhook); destructive ask first; "I'll do it myself" fold (open and first only when crsp cannot fix); "I did this, check again"; Checks pane; "Fix all N" in sequence (Q-D11). Depends: P3, P10. E2E: `jobs-doctor.spec.ts`, `jobs-doctor-fixtures.ts`, `runners-images-doctor.spec.ts`, new `doctor-fix.spec.ts`. Parity: Doctor, `?problem=docker,disk`, offline, webhook, service.

**P24 Leftovers pane** (M). Owns new `screens/doctor/Leftovers.tsx` + test. Depends: P23. E2E: `jobs-doctor.spec.ts` leftovers cases (after P23's). Parity: doctor-leftovers.

**P25 Get ready wizard words and entry** (S). Owns `screens/dependencies/{GetReady,ReadyDoor,plan}.tsx|ts`. Words and states as `ready6.tsx`; wizard states stay from the shared wizard part. Depends: P3. E2E: `offline-internet.spec.ts` ready cases. Parity: Doctor get-ready states.

### Release 7: Analytics (switches whole in P31)

**P26 Range and page frame** (S-M). Owns new `screens/analytics/range.ts` (`useAnalyticsRange`, `?days=` 1/7/14/30/90, default 14), `screens/analytics/AnalyticsLayout.tsx` (no tab row; crumbs and RangeBar), `shell/areas/analytics.ts` (no sub-pages). Depends: P3. E2E: `analytics-layout.spec.ts` frame cases.

**P27 Suggestions and Apply** (M). Owns new `screens/analytics/{Suggestions,SuggestionPage,ReviewBlock}.tsx`, `screens/insights/api.ts`, `screens/insights/words.ts`; deletes `insights/{DoNext,ActionWizard,steps,Finding}.tsx|ts` per Q-A1/A8. Depends: P26, P9. E2E: new `analytics-suggestions.spec.ts`.

**P28 Savings, Compare, Run elsewhere** (M). Owns `screens/analytics/{Savings,Compare}.tsx`, new `screens/analytics/Elsewhere.tsx`, `screens/savings/*`. Depends: P26, P9. E2E: `analytics-layout.spec.ts` savings/compare/elsewhere cases.

**P29 Charts and Run failures** (M). Owns new `screens/analytics/{Charts,Failures}.tsx` (Charts moved from `screens/jobs/Charts.tsx`), `screens/jobs/ChartsMachines.tsx`. Depends: P26, P9. E2E: `analytics-layout.spec.ts` charts case, new failures case.

**P30 Tests and Guardrails** (M). Owns `screens/insights/{Tests,Guardrails,RepositoryPanes,JobInsights,InsightsLayout,OverviewLine}.tsx`, new `screens/analytics/{TestsPane,GuardrailsPane}.tsx`. Depends: P26, P9. E2E: new `analytics-tests.spec.ts`, `ux-meter-lists.spec.ts`.

**P31 Analytics landing and switch** (M-L). Owns new `screens/analytics/{AnalyticsHome,words}.tsx|ts`, `screens/analytics/routes.tsx`, `AnalyticsScreens.ts`, `Insights.tsx` (delete), `LabelWaits.tsx`, `screens/jobs/{JobsHome,Elsewhere,Groups,JobColumnsClassic,JobsTemplated,csv,overviewStats}.tsx|ts` (delete if unused), `screens/insights/InsightsScreens.ts`. Two tiles, three question panes, folded Tests and Guardrails, More rows (Suggestions, Savings, Compare, Charts, Run elsewhere, Run failures, Insights, Queue analysis). Depends: P26-P30 joined. E2E: `analytics-layout.spec.ts`, `insights-fixtures.ts`, `deep-link.spec.ts` analytics links. Parity: Analytics and every sub-page, each range.

### Release 8: Setup (after CRSP672; switches whole in P38)

**P32 Machine setup page and runners** (L). Owns `screens/machines/{Machines,MachinePolicy,MachineDockerDisk,MachineLeavePool,MachineUptime,MachineRestart,Recovery,CompactNow,PoolSize}.tsx`, new `screens/machines/{MachineActions,MachineLimits}.tsx`, `screens/runners/*`. Stop / Restart / Remove inline rows, Limits pane (hook wait, CPU cap, paused until, runner limit), Runners by machine; RunnerPage kept (Q-S9). Depends: P8, P3. E2E: `flows-machines.spec.ts`, `machines-panes.spec.ts`, `machine-restart-gate.spec.ts`, `ux-runners-table.spec.ts`, `ux-pool-size.spec.ts`. Parity: setup-machine, setup-runners.

**P33 Add a machine** (M). Owns `screens/machines/AddMachine.tsx`, `screens/wizards/WizardScreens.ts`, `screens/settings/AgentInstallers.tsx` (install command block only). Depends: P11, P3. Q-S1. E2E: `flows-machines.spec.ts` add flow (after P32's), `agent-installers.spec.ts`. Parity: setup-add-machine.

**P34 Images and caches** (M). Owns `screens/images/*`, `screens/registry/*`, `screens/dependencies/Downloads.tsx`. One page, no `?tab=` row, per-system grouping (Q-S7). Depends: P3, P11. E2E: `runners-images-doctor.spec.ts`, `registry.spec.ts`. Parity: setup-images.

**P35 Size and backends** (S). Owns `screens/setup/SizePage.tsx`, `screens/repositories/JobSizes.tsx`. Depends: P3, P11. E2E: `ux-table-cells.spec.ts` sizes case. Parity: setup-sizes.

**P36 Repositories: add and repository page** (L). Owns `screens/repositories/*` except `JobSizes.tsx`, new `screens/repositories/{AddRepository,RepoCloud}.tsx`. Add a repository page, repository page with checks, runs-on PR progress (no Merge button, Q-S3), fallback mode. Depends: P11, P3, CRSP672. E2E: `flows-repos.spec.ts`, `repositories-panes.spec.ts`, `repo-check-fix.spec.ts`, `pool-change-progress.spec.ts`. Parity: setup-add-repo, setup-repo.

**P37 Cloud overflow** (M). Owns new `screens/setup/CloudOverflow.tsx`, `screens/settings/Overflow.tsx` (moved logic), `screens/settings/routes.tsx` (`/settings/cloud` -> `/setup/cloud`). Depends: P11, P3. Q-S2. E2E: new `setup-cloud.spec.ts`, `settings-save-bar.spec.ts`. Parity: cloud.

**P38 Setup hub and switch** (L). Owns `screens/setup/{Setup,SetupLayout,SetupSummary,PoolName,routes}.tsx` (SetupSummary -> new `SetupHub.tsx`), `shell/areas/setup.ts` (no sub-pages), first-run frame alignment (Q-S4). Hub: lead, Runners to fix, Repositories and Machines panes, Pool summary, More setup rows, action bar. Depends: P32-P37 joined. E2E: `routes.ts` setup lines, `pool-name.spec.ts`, `pool-setup-row-links.spec.ts`, `console-review.spec.ts` setup cases. Parity: setup (all presets), 16-layout smoke.

### Release 9: Settings, Audit, Help, cleanup

**P39 Settings values** (S). Owns `screens/settings/{settingRows,SettingsList,Settings,sections}.tsx|ts`. Values for Notices, Network ports, Cloud overflow (opens `/setup/cloud`), Sign-in address, Webhooks, App key; last-change line person-only with the audit sentence; drop the `look` template call. Depends: P37. E2E: `settings-save-bar.spec.ts`, `settings-no-dead-bar.spec.ts`. Parity: settings, settings-one, settings-advanced.

**P40 Audit lead and Help words** (S). Owns `screens/settings/AuditLog.tsx`, `screens/help/*`. Audit lead with the machine-reports sentence; Help links `/settings/cpu`, `/pool/now`; no join token. Depends: P16. E2E: `help.spec.ts`, `ux-term-help.spec.ts`. Parity: settings-audit, help (four tabs).

**P41 Retire per-layout templates** (M). Owns `packages/ui/src/layouts/registry.ts`, `packages/ui/src/layouts/screens/*`, the template files under `packages/ui/src/layouts/<slug>/` (not `visual.tsx`), `machineCard.ts`, `machineList.ts`, `stateStrip.ts`, `timelineForm.ts` if unused, their tests and CSS; `e2e/tests/web-console/ux-fixme.ts` and `scripts/design/*.known.json` entries the port fixed (remove only). Depends: P16-P40 joined (no console call site left). E2E: `ux-look.spec.ts`, `ux-look66.spec.ts`, `terminal-*.spec.ts`. Parity: full run, every page, 16-layout smoke.

## Cross-task notes

- Old console features the prototype lacks are listed per area in `gap.md`; each switch task moves or deletes them as the owner answers (Q-X3, Q-A1, Q-S5, Q-S6, Q-S9). Until answered, the brief keeps them in a folded pane rather than deleting.
- `screens/overview/*` (P16) and `screens/jobs/JobsHome.tsx` (P31) are deleted by their switch task only.
- Prototype words win, except: "slots" stays (Q-X5), no Update channel row (D194), no literal join code in Help, the console's longer test report format list.
