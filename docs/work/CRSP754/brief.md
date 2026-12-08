# CRSP754 brief: Legacy tab for console-only Analytics pages (D394)

Branch `CRSP754-analytics-legacy` from `origin/CRSP746-port-analytics` (after CRSP746 is READY), task CRSP754. Draft PR to `CRSP744-integration`.

## Owner (08 Dec 00:57, D394)
"Add those pages in a new tab (at the end) called "legacy" - I'll review live to decide what to keep or delete".

## Work
The console Analytics pages not in the prototype (tests, guardrails, insights, finding/:id, and any other CRSP746 listed in its report) go under one last tab "Legacy" in the Analytics tab row (shared tab row part, words in content). The Legacy tab lists them (shared list part, one row per page with a one-line what-it-shows); each keeps its address and works as today. finding/:id stays reachable from insights.

## Checks
Typecheck, lint, unit tests; headless 360/393/1300 on the Legacy tab and each legacy page: no console errors, no sideways scroll. Spec changes to docs/work/CRSP754/specs.patch.

## Rules
Read agent-common.md (setup; docs pin db9a623). Report within 10 min, push after every step. Never --no-verify, never bypass hooks, never touch .gitleaksignore/.gitleaks.toml, never commit spec files, no AI attribution. Final message first line READY or NOT READY.
