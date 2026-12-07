# CRSP646: join RELEASE-108 (CRSP622-integration) and make it green

STEP ZERO: `git fetch origin CRSP590-work-notes && git show origin/CRSP590-work-notes:docs/work/agent-common.md` and follow it (toolchain). You work ON branch `CRSP622-integration` (it does not exist on origin yet; you create and push it). No draft PR: the orchestrator opens the ready PR. Report in `docs/work/CRSP646-report.md` on the notes branch? No: put your report only in your final message.

Steps (the orchestrator did 1-4 locally but could not push; redo them exactly):
1. `git checkout -B CRSP622-integration origin/main`.
2. `git merge -s ours --no-edit -m "RELEASE-108: record RELEASE-107 branch history (same tree as main)" e7922b0bfa0287bd16595ba59b0e71e832d4b299` (tree must stay equal to origin/main; check with `git rev-parse HEAD^{tree} origin/main^{tree}`).
3. Merge, in this order, each `origin/<b>` with --no-edit: CRSP611-queue-orders, CRSP612-audit-live, CRSP628-win-service-exists, CRSP629-layer-getting-ready, CRSP630-review-as-on, CRSP632-actions-write, LOOK135-dates-settings, CRSP642-runner-home, CRSP635-pool-volume-scope.
4. Conflict rules:
   - Generated files (docs/index.html, docs/llms.txt, docs/features/index.md, docs/architecture/decisions.md, docs/docs-map.json, docs/design-system/next-version/review-visuals/index.html): take ours, rebuild at the end with the luismc-docs scripts (docs_index.py build; design_system.py visuals) as agent-common.md says.
   - docs/design-system/next-version/CHANGES.md: keep both sides' lines.
   - CRSP628 vs CRSP606 in docs/features/runners/spec.md both use **R5.186**: keep CRSP606 as R5.186, renumber CRSP628's requirement to **R5.202** and every CRSP628 reference to it (apps/controller/internal/backend/windows/{failure_test.go,scripts.go,windows.go}, apps/controller-console/src/screens/runners/{kinds.ts,PlainProblem.test.ts} "runners R5.186" lines, docs/features/{dependency-setup,runners,web-console}/changes/CRSP628.md). CRSP635 keeps R5.198-R5.201.
   - CRSP635 vs CRSP628 in apps/controller-console/src/screens/runners/{kinds.ts,AddRunners.tsx}: both rewrote `plainProblem`. Make ONE function that keeps both behaviours: CRSP628's Windows-service sentences (another program's service, marked for deletion, already exists) with their next action, and CRSP635's storage sentence with the machine name, its `isStorageProblem` + "Repair and try again" button, and its stripping of the old "remove it, fix the cause" advice. Keep both features' tests passing unchanged in meaning (PlainProblem.test.ts from CRSP628, CRSP635's tests); adapt call sites. Never weaken an assertion.
   - apps/controller/internal/gen/agent/v1/agent.pb.go: regenerate from the merged .proto with the repo's generator (see Makefile/buf config), never hand-merge.
   - docs/features/machines/spec.md last_verified: take the later date.
5. Fix the T2 observability spec note at join if docs_check flags it (CRSP635 brief note).
6. Run: go build ./... and go test for touched packages (backend/windows, runners, settings, queueorder, scheduler, agent gen users); pnpm vitest for screens/runners, settings, help; docs_check.py strict; design guards (scripts/design). Fix only join damage.
7. Push `CRSP622-integration` (normal push, hooks on). Never force-push, never --no-verify, never touch .gitleaksignore/.gitleaks.toml, no AI attribution. Repo PUBLIC.
Final message: READY or NOT READY, head sha, conflicts resolved and how, tests run.
