```delivery
task: LOOK129 (port T4, RELEASE-106)
branch: LOOK129-port-route-split
eta: 19:30 UTC (setup 15 min, refactor 50 min, unit + e2e of routes 25 min)
```
STEP ZERO: `git fetch origin CRSP590-work-notes main LOOK119-ci-run-prototype && git show origin/CRSP590-work-notes:docs/work/agent-common.md && git show origin/CRSP590-work-notes:docs/work/port-common.md` and follow both (toolchain, gitleaks, golangci-lint, hooks). Base: origin/main. Push your branch and open a DRAFT PR into main before the work, then push after each step.

Pure refactor, no visible change, so later page tasks own disjoint files. Move the routes in apps/controller-console/src/App.tsx into per-area modules screens/{setup,settings,doctor,help,analytics}/routes.tsx (analytics routes leave screens/jobs/routes.tsx); move the nav items in src/shell/Shell.tsx and src/shell/areaPages.ts into src/shell/areas/<area>.ts; update e2e/tests/web-console/routes.ts to parse every routes module; split e2e/tests/web-console/flows.spec.ts into flows-machines.spec.ts and flows-repos.spec.ts (same assertions). Do not change any address yet. Run the console unit tests, typecheck, lint, and the e2e specs ux-routes, a11y, flows-*, deep-link, keyboard, oldPaths locally if the sandbox allows, else dispatch CI on the branch.
