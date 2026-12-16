# OPS126 report

Status: NOT READY (code + tests green; golangci-lint and docs_check could not run here, auto-heal backoff not done)

## Root causes (Clean up now on a stopped/absent pool container)
1. Controller delivers `clean_now` only as the reply to a `RunnerClean` report entry for that runner (`agentlink.onRunnerClean`). A stopped/absent pool container lists no runner, `reportCleanFor` sends nothing on empty, so the ask is never delivered and ends by the 3m0s timeout. Hits the pool runner and its `-rNNN` registrations alike.
2. Even if delivered, `applyContainerHygiene` answered "pool does not list runner" and gave up: no start / recreate of the container, so clean.sh never ran.

## Fix
- `runners.Service.PushCleanNow` hook, called in `RequestCleanNow` for the runner and each registration; wired to new `agentlink.Link.PushCleanNow` (RunnerHygiene clean_now, no report needed).
- Agent `revivePool` (containerclean.go): start pool (`StartPersistentPool`: start if stopped, create from image + volumes if gone), re-list; runner found -> clean.sh; runner absent -> ends clean ("" , state gone); start fails -> ends with cause. `containerRunners.StartPool` in caches_wiring.go.

## Tests (failed before, pass now)
- runners: TestCleanNowIsPushedToTheAgentWhenAsked
- agentlink: TestPushCleanNowReachesTheAgentWithoutAReport
- agent: TestContainerCleanNowStartsAStoppedPoolAndCleans, TestContainerCleanNowOnAGoneRunnerEndsClean, TestContainerCleanNowThatCannotStartThePoolSaysWhy

## Gate
- go test runners, agent, agentlink, cmd/crsp: ok. gofmt, go vet clean.
- golangci-lint: could not run (binary built with go1.25, config targets 1.27.5).
- docs_check / docs_fold.py: not present in this environment; change note written by hand (docs/features/runners/changes/OPS126.md, patch), spec R5.91 updated.

## Not done (why NOT READY)
- Auto heal (no click) for a runner the stopped pool does not list: still depends on a report entry; no retry with backoff or final runner recreate. Needs the owner's call on scope.
- Stale registration `-r1298239042` still listed: existing sweep removes only offline registrations nothing owns; not changed. Doctor "skipped" checks are consequences of the stopped container.
- Not verified on the real GameRoomPC.
