# CRSP746 brief: port the prototype's Analytics area into the console (RELEASE-131)

Branch `CRSP746-port-analytics`, task CRSP746. Read `git show origin/CRSP590-work-notes:docs/work/r130-port-common.md` and `agent-common.md` first and follow both.

## Scope
/analytics and every /analytics/* sub-page (suggestions and a suggestion, savings, compare, charts, elsewhere, failures; one range for all).

Find the prototype screens through `apps/ci-run-prototype/src/main.tsx` on `origin/LOOK145-review-1207` and port every one listed, with every tab, state and action, to the console. Doctor, Analytics and Settings are three agents working at the same time: touch only your area (see "Not yours" in the common brief).

## Orchestrator answers to the first run's questions (08 Dec 00:40; owner asleep, safe defaults, open in the morning)
1. packages/ui: see "Shared UI" in r130-port-common.md (copy needed parts unchanged; no full sync).
2-3. Suggestions with applied/hidden state, Run elsewhere and the failure-cause split: agent CRSP752 adds the controller endpoints (owner chose the same for Doctor, D382). Read its contract when it lands (`git show origin/CRSP752-analytics-apis:docs/work/CRSP752/contract.md`) and build on it; until then build the pages against that contract with the honest empty state. Do not edit Go code.
4. Console routes not in the prototype (tests, guardrails, insights, finding/:id): keep them working and reachable by address, out of the new Analytics tab row; list them in the report.
Continue the branch `CRSP746-port-analytics` (draft PR #912). This runs for hours: never stop for size.
