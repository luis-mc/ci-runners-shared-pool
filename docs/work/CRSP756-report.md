# CRSP756 report

Status: READY

## Causes and fixes
1. Codegen drift: `sqlcgen/models.go` lacked the `JobUsage` struct (table job_usage from the migrations). `go tool task codegen` regenerated it; `scripts/ci/codegen-drift.sh` now says "codegen drift: none".
2. Guard no-hardcoded-addresses: the console wrote `https://github.com` (links.tsx) and `https://crsp.local` (help topics). GitHub links of the run and job pages are now built from the run's `html_url` (the controller builds it from CRSP_GITHUB_URL); without it they are plain text and *See it on GitHub* is not drawn. The Help install sample uses `https://crsp.example.com`. Guard passes; console vitest (586 tests in crsp, jobs, help, shell) passes.
3. Docs check strict: tray spec checked against CRSP731 (paths moved to the consolepath package, same values: still true, change note sets last_verified); web-console spec updated (GitHub links, loading headings) plus change notes. `docs_check.py --strict`: 0 errors, 0 warnings.
4. E2E (run here with Playwright on a build of this head; CI differs from the local run because CI builds carry a real version stamp that differs from the mock's v1.4.0, so the page reloads once on its first move (CRSP723), and shards run 4 workers on slow runners):
   - choice-align:92 (bulletin): the machine settings sit in the closed More section (CRSP735) and the page draws again soon after it opens; the spec waited for the box before it opened the folds, and `boundingBox` waited inside a try. Spec fix: every try opens the folds and asks at once. 72 of 72 pass (repeat 3, 4 workers).
   - ux-look66:41 Pool > Machines: the machine list is a `treegrid` since CRSP735 (the page's own unit test says so). Spec fix: role `treegrid`. 12 of 12 pass.
   - pool-jobs:72 and ux-jobs-rows:126: the reload above destroys the page between the click and the measure ("Execution context was destroyed"). Spec fix: the measure is tried again until it answers.
   - ux-routes:143 `/analytics/suggestions` and `/analytics/finding/:id` (loading): the two pages drew no h1 while they loaded (reproduced with CPU load: 12 of 12 failed). App fix: both pages pass `heading` to the shared `Load`. All pass under load now.
   - Not committed (agent-common): the four spec texts are in the PR body.
5. Windows arm64 LC-10: the hook socket moved into the data folder (CRSP718, `C:\ProgramData\crsp\hook\agent.sock`), so the LC-10 snapshot compared it byte for byte. The reinstall does not rewrite a config; the service binds a new socket file at each start. Root fix: `scripts/lifecycle/windows.ps1` lists `hook\agent.sock` in `$script:RuntimeFiles` (runtime state, like agent\local-join). The LC-10 check stays; the rest of hook\ is still compared. Could not run the Windows lane here: verify on the next CI run.

## Tests
- guards/no-hardcoded-addresses.guard.test.ts: 2 passed
- vitest controller-console: crsp, jobs, help, shell: 586 passed; analytics, insights: 91 passed
- codegen-drift.sh: none; docs_check --strict: 0/0
- e2e: see above
