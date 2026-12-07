# CRSP747 brief: port the prototype's Settings area into the console (RELEASE-131)

Branch `CRSP747-port-settings`, task CRSP747. Read `git show origin/CRSP590-work-notes:docs/work/r130-port-common.md` and `agent-common.md` first and follow both.

## Scope
/settings, /settings/:key rows, /settings/audit (Audit log), the Updates page and the states page reached from Settings.

Find the prototype screens through `apps/ci-run-prototype/src/main.tsx` on `origin/LOOK145-review-1207` and port every one listed, with every tab, state and action, to the console. Doctor, Analytics and Settings are three agents working at the same time: touch only your area (see "Not yours" in the common brief).
