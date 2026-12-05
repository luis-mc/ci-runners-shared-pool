# LOOK146: plan the full console port to the prototype (planner, no code)

STEP ZERO: `git fetch origin CRSP590-work-notes main LOOK145-prototype-review && git show origin/CRSP590-work-notes:docs/work/agent-common.md` and read `origin/CRSP590-work-notes:docs/work/port-common.md` (owner decisions 04 Dec, acceptance rules). Repo is PUBLIC. You write plans and briefs only; you change no product code.

Facts (owner found 05 Dec 18:05 by comparing screens): the installed console (main, v0.1.67) does NOT look like the prototype. The 04 Dec plan (LOOK125: RELEASE-106 foundations, 107 Settings/Audit/Help, 108 Analytics T17-T18, 109 Doctor T19, 110 Setup T20-T23) shipped only 106 and 107. T17-T23 were never built; RELEASE-108/109/110 carried other fixes. The Overview and Pool areas (prototype Now, History, Radar, Machines; run and job pages LOOK141/142) were held back by the owner until "the round 1 port"; that time is now.

Source of truth: the prototype at `origin/LOOK145-prototype-review`, folder `apps/ci-run-prototype/src` (main.tsx routes; screens.tsx, runs7.tsx, history6.tsx, machines8.tsx, machine7.tsx, setup6.tsx, setup8.tsx, doctor6.tsx, analytics6.tsx, tests6.tsx, settings6.tsx, help6.tsx, ready6.tsx, store.ts). Console: `apps/controller-console/src`, shared UI `packages/ui/src`. Compare them page by page (routes, nav, every section, words, states, actions, data each needs from the API).

Deliver on the notes branch (`docs/work/port2/`, push to CRSP590-work-notes):
1. `gap.md`: per prototype page, the console page today, what differs, and the API data each section needs that the controller does not serve yet (name the endpoint or the missing field).
2. `plan.md`: tasks that port EVERY prototype page and the nav (Now, Setup, Doctor, Analytics, Settings, Help; Pool sub-pages; machine, repository, run and job pages; wizards). Each task: ID placeholder P1..Pn, files it owns (no two tasks own one file; shared parts first), backend work, size, dependencies, e2e specs it changes, and its parity acceptance (prototype vs console at 1300 and 393 px, Radar full plus Terminal and Bulletin; a per-detail difference list that must be empty). Group into releases in order (backend/contract first, then one area per release, each area switching whole). Keep in mind CRSP672 (in flight) renames Setup routes to /setup/repos, /setup/sizes and must not be redone.
3. One brief per task, `docs/work/port2/briefs/P<n>.md`, ready for a Sonnet cloud agent (STEP ZERO line as above, branch `<ID>-<slug>` off origin/main, draft PR, e2e rule: the cloud cannot pass the local e2e gate, so put spec changes in a last commit and give the diff in the final message if refused).
4. `questions.md`: anything the prototype leaves open that the owner must decide (with your recommendation).

Final message: the release list with task count each, the top 5 gaps, the questions, and the notes commit sha.
