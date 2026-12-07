# CRSP746 brief: port the prototype's Analytics area into the console (RELEASE-131)

Branch `CRSP746-port-analytics`, task CRSP746. Read `git show origin/CRSP590-work-notes:docs/work/r130-port-common.md` and `agent-common.md` first and follow both.

## Scope
/analytics and every /analytics/* sub-page (suggestions and a suggestion, savings, compare, charts, elsewhere, failures; one range for all).

Find the prototype screens through `apps/ci-run-prototype/src/main.tsx` on `origin/LOOK145-review-1207` and port every one listed, with every tab, state and action, to the console. Doctor, Analytics and Settings are three agents working at the same time: touch only your area (see "Not yours" in the common brief).
