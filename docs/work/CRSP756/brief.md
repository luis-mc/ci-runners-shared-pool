# CRSP756 brief: fix the red first CI of RELEASE-129 (Sonnet, cloud)

Read docs/work/agent-common.md first, and apply it with these changes:
- The base is `CRSP724-integration`, not CRSP590-integration.
- Your branch is `CRSP756-r129-ci-fix`. Create it from `origin/CRSP724-integration` (head 5b9437f47) and push the report within 10 minutes.
- Open the draft PR to base `CRSP724-integration`.

RELEASE-129's ready PR is #921, head 5b9437f47. Its first CI run failed in the places below; the excerpts follow. Fix every cause, and change as little as possible. A full local e2e run passed on this same head, so for every e2e failure, first find why CI differs: a shard, a timing, a missing fixture or a test-trim change (CRSP750 trimmed tests).

1. **Codegen drift.** `apps/controller/internal/store/sqlcgen/models.go` differs from what `go tool task codegen` produces. Run it and commit the result.
2. **Guard `guards/no-hardcoded-addresses.guard.test.ts`.** It flags two lines:
   - `apps/controller-console/src/screens/crsp/common/links.tsx:114` has https://github.com;
   - `apps/controller-console/src/screens/help/topics.tsx:196` has https://crsp.local.
   Use the shared address helpers or config the guard expects. Never loosen the guard.
3. **Docs check (strict).** It warns that `docs/features/tray/spec.md` and `docs/features/web-console/spec.md` are older than their code. Read the code changes since the spec's date. Update the spec where it is wrong; only where it is still true, set last_verified with the docs scripts. Then run `docs_index.py build` and `docs_check.py --strict`, which must give 0 errors and 0 warnings.
4. **E2E: these tests failed.** Run each failing file locally in the sandbox with Playwright, then fix the app or the spec. Fix the spec only when the change on the page was intended. Run each failing file again until it passes.
   - `choice-align.spec.ts:92` "five Budget and slots boxes share one top line" at 393 px
   - `pool-jobs.spec.ts:72` "a job opens its page, and History comes back from it" at 393 px
   - `ux-routes.spec.ts:143` on `/analytics/suggestions` (loading) and `/analytics/finding/:id` (loading)
   - `ux-jobs-rows.spec.ts:126` "a job of History lands on the job page..." at 1300 px
   - `ux-look66.spec.ts:41` "Pool > Machines" at 360, 393 and 1300 px, dark and light (6 tests): the expected element is not visible
   Follow agent-common: do not commit spec files. Put each changed spec's full text in the PR body under its path, and commit app fixes normally.
5. **Windows arm64 lifecycle step LC-10.** The failure reads: "reinstall of the same version changed config or data: files changed: C:\ProgramData\crsp\hook\agent.sock". The lane passed on main before this. A socket file is runtime state, not config or data. Find where LC-10 lists the files it compares, probably under scripts/ or installer/ lifecycle, and decide whether the check should skip sockets or the reinstall really rewrites the hook socket. Fix it at the root and say which in the report. Never remove the LC-10 check.

Run only the tests you touched: go tests for any package you changed, vitest for touched console files, and the guard test.

End: put READY or NOT READY in your report's Status line. Then, as agent-common says, remove docs/work in your last commit, and give the full spec texts in the PR body.

## Excerpts
## codegen drift
﻿2026-12-08T01:35:49.9681800Z ##[group]Run bash scripts/ci/codegen-drift.sh
^[[36;1mbash scripts/ci/codegen-drift.sh^[[0m
shell: /usr/bin/bash -e {0}
env:
  PNPM_HOME: /home/runner/setup-pnpm/node_modules/.bin
##[endgroup]
^[[32mtask: [codegen:api] go tool oapi-codegen -config packages/contract/oapi-codegen.yaml packages/contract/openapi.yaml
^[[0m^[[32mtask: [codegen:api] go tool oapi-codegen -config packages/contract/oapi-codegen-client.yaml packages/contract/openapi.yaml
^[[0m^[[32mtask: [codegen:sql] go tool sqlc generate
^[[0m^[[32mtask: [codegen:proto] go tool buf generate
^[[0m^[[32mtask: [codegen:ts] pnpm --filter @crsp/contract run codegen
> @crsp/contract@0.0.0 codegen /home/runner/work/ci-runners-shared-pool/ci-runners-shared-pool/packages/contract
> openapi-typescript openapi.yaml -o ts/generated/schema.d.ts
✨ openapi-typescript 7.13.0
🚀 openapi.yaml → ts/generated/schema.d.ts [540.1ms]
^[[0mcodegen drift: regenerated files differ from the tree.
23c23
< 0a212575019bbdf70d992558002a95badfd1ca966cc11def75aa343c30c8aef6  apps/controller/internal/store/sqlcgen/models.go
---
> a7c339b77c40ee2bafffc676db6ce54a9c78c5554d1eae7ca8add674a2fc74b0  apps/controller/internal/store/sqlcgen/models.go
Run 'go tool task codegen' and commit the result.
##[error]Process completed with exit code 1.
## guard no-hardcoded-addresses


##[error]AssertionError: expected [ …(2) ] to deeply equal []

Expected
+ Received

[]
+ [
+   "apps/controller-console/src/screens/crsp/common/links.tsx:114: absolute address https://github.com",
+   "apps/controller-console/src/screens/help/topics.tsx:196: absolute address https://crsp.local",
+ ]

 ❯ guards/no-hardcoded-addresses.guard.test.ts:102:22


##[error]Process completed with exit code 1.
## docs check
WARNING T2 docs/features/tray/spec.md: code changed 2026-12-07 after the doc was last touched or verified (2026-11-30)
WARNING T2 docs/features/web-console/spec.md: code changed 2026-12-08 after the doc was last touched or verified (2026-12-07)
docs_check: 0 error(s), 2 warning(s)
##[error]Process completed with exit code 1.
## e2e shard 1
  1) e2e/tests/web-console/choice-align.spec.ts:92:7 › choice rows, bulletin at 393 px › the five Budget and slots boxes share one top line 

    Error: Timeout 5000ms exceeded while waiting on the predicate

      126 |               return Boolean(b);
      127 |             })
    > 128 |             .toBe(true);
          |              ^
      129 |         }
      130 |         // At 1300 px the four sit on one row; on a phone they wrap, so each pair on one row shares a top.
      131 |         const field = (n: string) =>
        at /home/runner/work/ci-runners-shared-pool/ci-runners-shared-pool/e2e/tests/web-console/choice-align.spec.ts:128:14

