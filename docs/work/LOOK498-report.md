# LOOK498 report (machines and runners fixes)

Branch LOOK498-machines-runners-fixes. Written first, kept current.

## Items

1. Waiting for GitHub. DONE (console). `screens/runners/waiting.ts`: a `creating` runner, or `not_registered` for under 5 minutes, shows "waiting for GitHub, {time}" on the list, the machine Runners tab and the runner page (note with elapsed time). Drain is off with "It is not online." for a runner that is not online. After 5 minutes the page note offers Remove, and the Issues tabs list it. The Doctor finding "not registered on GitHub" of a runner still inside the grace is left out of the machine and Runners Issues (`settledFindings`); the Doctor page itself is LOOK496 and not touched. Not verified: why the real runner stayed `creating` for 2+ minutes in the controller (not investigated; the backend `Truth` keeps the stored `creating` state until set-up ends).
2. One name. PARTLY. `runners/pool.go githubNameOf`: a pool runner is listed (list, page, machine page) by the name of its oldest live registration, the name GitHub shows. Test `TestPoolViewShowsGitHubName`. Findings of the Doctor are matched by id or name on the pages. NOT done: the stored text of old audit rows and the Settings "Last change" sentence keep the name written at that time (audit notes are text stored at write time); a pool runner with registrations of several names on GitHub still has only one displayed name.
3. Runners tab words. DONE. The lead names the real button (`Add 2 runners`...), title "Change the runners" once made, "Nothing has changed..." only when every runner is online (else "{n} runners are not online yet"). The Add a machine step keeps "Make these runners" (that button exists there). Tests: RunnerProposal.test.tsx updated.
4. How many. DONE. `runnersThatFit` (capacity.ts): values above what the share holds at the chosen size and the typical job are listed but off, with the reason.
5. Runners page line "Runners are made on a machine." plus the link Open Machines. DONE. No Add button.
6. Machine Overview engine words. DONE (`MachineReady.tsx`): an engine is named only when a Linux runner, or no runner yet, needs one. Test in MachineReady.test.tsx.
7. Scan setting. DONE. The contract and the scan service existed; the controller never wired them (501 "not built yet"). `cmd/crsp/netscan_wiring.go` keeps the permission (off by default) and the ignore list in the settings table; `api.SetNetScan` is called in `areas_wiring.go`; each change is audited (`network_scan.set`, words in `audit/words.go`). No contract change. The scan itself (TCP probes on the controller's network cards) is built; I did not run a real scan on this PC. Test `TestScanStoreKeepsChoices`.
8. Issues N. DONE for the machine pages: one `machineIssues` rule (Doctor findings, controller flags for machines and runners, missing components) used by the Machines list and the machine tab; the Runners page uses the same runner part. Doctor counting itself is LOOK496.

## Tests

- Go: runners (TestPoolViewShowsGitHubName), cmd/crsp (TestScanStoreKeepsChoices), audit words scan, api netscan; `go test ./internal/runners ./internal/audit ./internal/api ./internal/netscan ./cmd/crsp` green.
- Console: `waiting.test.ts` (new), RunnerProposal.test.tsx, MachineReady.test.tsx; the whole console vitest run was green (2086 tests).
- Docs: content.md section "Machines and runners fixes, LOOK498", CHANGES C-LOOK498-1, change notes in machines and runners, spec text; docs_index build, design_system visuals, docs_check: 0 errors.

## Not verified

The live console (127.0.0.1:8460) was not opened; no browser check of the new words on real data.
