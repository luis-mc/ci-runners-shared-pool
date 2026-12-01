# CRSP514: Turn on and Turn off review (P)

Browser review of luis-mc/moobable on the owner's console, 01 Dec 2026 21:46 to 21:55 UTC, against CORE-1 to CORE-7. Tested the pool list, Turn off (Review, Turning off, Done), Turn on (Review, Turning on, Done) and the repository page it ends on (`/setup/pool/luis-mc/moobable#needs`).

## Findings

1. **Turn off says one thing, does another (CORE-4).** Review: "Their settings (repository variables) stay as they are." The run then deletes CRSP_RUNS_ON_LINUX, CRSP_RUNS_ON_WINDOWS and CRSP_RUNS_ON_WINDOWS_SMALL ("No workflow reads it").
2. **A Review left open fails late (CORE-3, CORE-5).** After a few minutes on Review, pressing Turn off ends on Done with "Nothing more was changed. the plan is out of date; make a new one": lowercase second sentence, no cause, repository tagged "waiting". "Try again" goes back to the list and loses the ticks. Expected: say the plan is older than N minutes, and "Check again" keeps the choice.
3. **Turn on does not check first (CORE-6).** Review shows 3 variables the controller will write, raw JSON in the details. The scan of what the repository needs comes after Done, so green "Done, 1 repository now uses the pool" is followed by "needs a fix".
4. **Turning on shows no reason for waiting (CORE-3).** "Adjust the pool runners" takes about 25 s with no words. The command log is open by default and shows raw variable JSON and paths.
5. **Done is not the end (CORE-5).** It says the repository uses the pool while its jobs cannot run; What now? says "Push a commit" next to a needs-a-fix row (CRSP512 covers the fix button).
6. **Turn off Done has no what-next.** It never says where the repository's jobs go now (GitHub-hosted, or stuck), or what happens to a job that is running and to open pull request checks.
7. **Repository page.** Title shown twice; Needs far down a very long page; State shows "variables ok" next to "needs a fix"; Rollout step "Off: No trial" next to "Pool on" (two meanings of on); three panes fail with 501; the pool-wide Cost table sits here (CRSP512 covers 501, needs, cost table).
8. **Pool setup.** Tile says "webhooks delivering" while the App has no webhook (polling every 15 s). Bottom bar says "0 selected" with a row ticked in Using the pool.
9. **Good:** "First run is not finished. Next: turn on the first repository." banner; the list updates on its own; one primary button per step.

## Proposed design

One Turn on wizard: Pick, Check, Apply, Done.
- Check reads the repository (scan) and shows in plain words what the pool will do, what is fine, and what needs a fix, with each fix as a button here. Nothing is written yet.
- Apply shows each step in words with a time hint, log closed by default.
- Done says in one sentence whether jobs run on the pool now. When they cannot, Done does not show green.

One Turn off wizard: Pick, Review, Apply, Done.
- Review states exactly what is removed and what stays, and where jobs go afterwards.
- A Review older than N minutes is refreshed in place; the user keeps the choice.

Both wizards use the one shared wizard part, one set of words in content.md, and the shared Needs part from CRSP512.
