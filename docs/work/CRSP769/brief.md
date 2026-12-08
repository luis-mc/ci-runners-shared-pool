# CRSP769: Audit log page and phone time picker from the Settings port (RELEASE-131, owner D416)

Base `origin/CRSP753-ui-sync`. Branch `CRSP769-audit-picker`, draft PR to `CRSP744-integration`.

The owner keeps the console's Settings page (D415); the Settings port CRSP747 (branch `origin/CRSP747-port-settings`, PR #913, closed after you finish) is not merged. Take only these parts from it:
1. **/settings/audit**: shared Table + FilterBar (search, From chips, Who), Details fold, Export, Load more, live refresh.
2. **Time picker at phone width**: `PickerSheet`, `TimeSheet`, `TimeOfDayPicker`, the TimePicker phone-sheet branch, and `SettingRow` `locked`, with their tests. CRSP753 synced packages/ui with the review build and may already hold some of these: keep one copy of each part (CRSP753's when equal), never two.
Do NOT take the /settings page rework, its panes, in-place rows or the Updates pane. Do not touch Pool configuration, Machines or Settings rows (CRSP767 moves the pool values).
Check /settings/audit and the time picker at 360, 393 and 1300 px against the prototype (review build). Content words in content.md; design-system checklist in the PR body.

## Rules
- Toolchain: Node 24, pnpm; Go with GOTOOLCHAIN=go1.27.4; golangci-lint as in CI.
- First: create the branch, push it, open the draft PR, then work. Write your report in docs/work/<TASK>/report.md on your branch, keep it current, push after every step.
- Test only what you touch (go test -race on touched packages, vitest on touched files, typecheck, lint). Run `python3 scripts/delivery/branch_gate.py --base-ref <your base>` before READY.
- Contract first: change `packages/contract/openapi.yaml`, regenerate Go and TS types with the repo scripts, never hand-edit generated files.
- Never --no-verify, never bypass hooks, never DELIVERY_FREEZE_OVERRIDE, never touch .gitleaksignore/.gitleaks.toml; fake secrets built at run time. No AI attribution, no Co-Authored-By.
- Feature spec + change note (docs_fold.py note) in the same branch for behaviour changes; docs_check before READY.
- Final message first line READY or NOT READY, then what changed, tests run, and anything left.
