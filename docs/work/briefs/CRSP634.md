```delivery
task: CRSP634 Research and plan: Linux runner add on a Windows machine fails in the "pool volumes" step (owner browser test CRSP633)
branch: none (plan only; write the plan to the notes branch)
eta: 00:45 UTC (read code 20, reproduce reasoning 15, plan 15)
```
STEP ZERO: `git fetch origin CRSP590-work-notes main CRSP605-integration && git show origin/CRSP590-work-notes:docs/work/agent-common.md`. Read `git show origin/CRSP590-work-notes:docs/work/turn-on-test/log.md` (issues T-8..T-11 and the full error).
You are the research and planning agent (Opus). Do NOT change product code. Repo is public: no security detail beyond what the code needs.
Find in apps/controller (container backend, runners/pool.go, images/persistent*, the "pool volumes" step; RELEASE-104 CRSP597 "pool volume owner fix") why adding a persistent Linux runner on a Windows machine (Docker Desktop) runs chown over the whole shared /state and /deps/layers and fails on: EBADMSG dirs in OTHER runners' state, root-only apt partial dirs, setuid files in the browsers layer.
Answer: (1) the exact code path and why it touches other runners' data; (2) why "Bad message" happens (damaged files on the volume? virtiofs? overlay?) and how crsp should detect and heal damaged state (e.g. move a damaged runner state aside and start it clean, with an audit row); (3) the right ownership model (per-runner subdir only, never -R over shared layers; layers read-only for runners); (4) T-9/T-10: one plain sentence + one button in the wizard (e.g. "Repair the pool volumes" / "Retry") instead of raw chown text three times; (5) T-11 runner number reuse vs leftover state; (6) test plan (unit with fakes, and a container-level test if CI has Docker); (7) risks and what must not change.
Write the plan to docs/work/plans/CRSP634-plan.md on branch CRSP590-work-notes (commit, `git pull --rebase` then push; never force). It must be a brief a Sonnet agent can implement as task CRSP635 on a branch off origin/main with a draft PR into main.
Final message: plan path, the root cause in 3 lines, and the fix list.
