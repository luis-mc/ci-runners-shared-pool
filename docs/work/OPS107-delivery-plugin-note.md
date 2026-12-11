# OPS107: delivery plugin defect note (DRAFT, not filed)

Status: draft for the owner to send to the luismc-delivery plugin. No issue was filed. Found by LOOK286, fixed in
this repository by OPS107 (RELEASE-153, owner decision D245). Plugin version in this repository: delivery 1.98.0
(applied by RELEASE-149, CRSP801).

## 1. The gate's `unit-go` step ignores how the project runs Go tests

**What.** The installer writes this step into `scripts/delivery/gate.json`:

```json
{ "name": "unit-go", "scope": "changed", "run": "go test -short -timeout 10s ./...", "track": "go", "paths": "go" }
```

`go test -timeout` limits one package binary, not one test. This project runs Go tests in tiers
(`scripts/ci/go-test.sh` with `scripts/ci/go-tiers.json`): unit packages 10 s, integration packages 60 s, slow
packages in chunks of 60 s each (`apps/controller/internal/store`: 8 chunks, about 302 s in all). With one flat 10 s
limit, `store` (`jobsdata_bench_test.go`) and `images` (`persistent_test.go`) always time out in the gate, and
`apps/controller/internal/api` timed out once. So on a clean `origin/main` the gate fails for every change that
reaches the repository root (`changed_dirs` `.`), and the pre-push hook refuses the push.

**Also.** The same `gate.json` already has a project step `unit` that runs `bash scripts/ci/go-test.sh -short`, so
the installer's `unit-go` is a second, stricter run of the same tests.

**Local fix (OPS107).** `unit-go` now runs `bash scripts/ci/go-test.sh -short`: the CI runner, the same groups and
per-group limits, no limit raised, no package skipped. `gate.json` is written by the installer, so the next installer
run may put the flat command back.

**Ask.** The installer should not overwrite a project's own Go test command: keep the `run` of an existing `unit-go`
(or of a step that already runs the project's test script), or read a `go_test_command` from the config. If it must
write a default, it should not apply one flat `-timeout` to every package.

## 2. CI does not run the test cost lint

**What.** `scripts/delivery/test_cost_lint.py` runs only in the branch gate (`branch_gate.py`,
`test_cost_checks`). No workflow ran it, so a change merged by the CI path, never gated, brought findings to main:
RELEASE-142 (dd6abeae) added 5 findings in `e2e/tests/web-console` (2 x TC-2 networkidle, 3 x TC-1 test calls in
nested loops) after the baseline was written (511f1b3, RELEASE-149). From then on every gate on main failed
`test-cost-lint` for code the branch did not touch.

**Local fix (OPS107).** The 5 findings are fixed, and `ci.yml` (job `lint`, next to the `.gitleaksignore` guard) runs
`test_cost_lint.py --root . --strict` with `--base origin/<base>` on pull requests, with the same baseline file.

**Ask.** The CI installer should add this step itself wherever it installs the lint in the gate, so the gate and CI
judge the same thing.

## 3. A renamed test counts as a removed test

**What.** `test_budget.py --dup-check` (DL520, run by the gate) finds test names by their definition line. A test
whose title changes, or a looped `test()` folded into one test with `test.step()` per case (the fix that TC-1 asks
for), is reported as removed: `WARN: <file>: test <old title> is removed with no Dup-test line`. OPS107 shows three
such warnings, one per spec it folded, though no check was dropped. It is a WARN, never a block, but it asks for a
`Dup-test:` line that claims a duplicate where there is none, and it fires on exactly the change the lint asks for.

**Ask.** Treat a title that is removed and added back in the same file (as a test or as a `test.step`) as a rename,
or let the PR text say `Renamed-test: <old> = <new>`; keep the WARN for a test whose checks are gone.
