# CRSP749 brief: controller Doctor checks and fix details (RELEASE-131, D382)

Branch `CRSP749-doctor-checks` from `origin/CRSP744-integration`, task CRSP749. Draft PR to `CRSP744-integration`.

## Owner (08 Dec, D382): "Add the missing checks too"
The prototype Doctor (`apps/ci-run-prototype/src/doctor214.tsx` on `origin/LOOK145-review-1207`) shows problems the controller cannot detect yet. CRSP745 (another agent, branch `CRSP745-port-doctor`) ports the Doctor UI into the console at the same time. You own the controller side only (Go, `apps/controller/...`, plus API types/OpenAPI and the console API client types if generated).

## Work
1. Read the controller's doctor findings code (grep `doctor` under apps/controller/internal) and the prototype's problem list (`demoOn(...)` entries in doctor214.tsx).
2. Add detection for each missing problem, real signals only: GitHub webhook late (last delivery age), queued jobs no runner can take (e.g. macOS labels with no Mac machine), CPU cap reached on a machine, repository permission missing for the app, a runner on GitHub that crsp does not know, a crsp runner record GitHub does not know, runner service stopped. Never invent data; a check that cannot know says unknown.
3. Add per-fix fields to every finding, keeping the existing shape and adding optional fields: `fix.what` (what the fix does, one sentence), `fix.target` (object it changes), `fix.command` (the crsp command, if any), `fix.admin` (needs administrator). Fill them for existing findings too. Words follow docs/design-system content rules.
4. Unit tests for each check (table tests, at most 20 cases per test, no sleeps). Update the feature spec and add a change note (docs_fold.py note). Push the API contract change first (types + a short `docs/work/CRSP749/contract.md`) within 30 min so CRSP745 can read it: `git show origin/CRSP749-doctor-checks:docs/work/CRSP749/contract.md`.
5. Go tests, golangci-lint, console typecheck if API types changed.

## Rules
Read `git show origin/CRSP590-work-notes:docs/work/agent-common.md` (setup; docs pin db9a623). Report `docs/work/CRSP749/report.md` pushed within 10 min, then after every step. This runs for hours: never stop for size. Never --no-verify, never bypass hooks, never DELIVERY_FREEZE_OVERRIDE, never touch .gitleaksignore/.gitleaks.toml, never commit spec files (e2e patches go to docs/work/CRSP749/specs.patch), no AI attribution, never name third-party runner services, no literal addresses in Go. Final message first line READY or NOT READY, then head sha, PR, each check added.
