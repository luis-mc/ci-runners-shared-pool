# CRSP760: Doctor data the prototype needs (RELEASE-134, owner D409 "All three now")

Base `origin/CRSP749-doctor-checks` (the Doctor fix fields, in RELEASE-131). Branch `CRSP760-doctor-data`, draft PR with base `CRSP749-doctor-checks` (the orchestrator retargets it after RELEASE-131 merges). API and engine only; no console screen work (CRSP763 draws it).

The console Doctor port (PR #914, CRSP745) lists three things the API cannot give:
1. **"crsp saw" line.** A finding has one `detail`. Add an optional `saw` field: the plain fact crsp measured, with value and time ("Docker did not answer for 3 min", "disk 94% full, 6 GB free"). Every check that is not ok fills it; never invent it.
2. **Caused by on repositories.** A machine or service problem hurts the repositories whose jobs run there. Add `affects`: the repositories (and runners) a finding blocks, from the pool's routing (which repo's jobs can land on that machine/runner). The repository's problems list then includes those findings, so the console can show "Caused by <machine problem>".
3. **Missing checks** the prototype shows and the engine lacks: (a) CPU cap did not apply (the set CPU budget is not in force on the machine), (b) runner has wrong labels (labels differ from what the pool expects for its type/OS/size), (c) GitHub App cannot read Actions settings (permission missing). Each with severity, `saw`, and the fix fields (`what`, `target`, `command` only when real, `admin`).

Table tests, at most 20 cases each, no sleeps. Update the doctor feature spec + change note.

## Rules
- Toolchain: Node 24, pnpm; Go with GOTOOLCHAIN=go1.27.4; golangci-lint as in CI.
- First: create the branch, push it, open the draft PR, then work. Write your report in docs/work/<TASK>/report.md on your branch, keep it current, push after every step.
- Test only what you touch (go test -race on touched packages, vitest on touched files, typecheck, lint). Run `python3 scripts/delivery/branch_gate.py --base-ref <your base>` before READY.
- Contract first: change `packages/contract/openapi.yaml`, regenerate Go and TS types with the repo scripts, never hand-edit generated files.
- Never --no-verify, never bypass hooks, never DELIVERY_FREEZE_OVERRIDE, never touch .gitleaksignore/.gitleaks.toml; fake secrets built at run time. No AI attribution, no Co-Authored-By.
- Feature spec + change note (docs_fold.py note) in the same branch for behaviour changes; docs_check before READY.
- Final message first line READY or NOT READY, then what changed, tests run, and anything left.
