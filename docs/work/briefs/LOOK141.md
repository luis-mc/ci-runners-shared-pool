```delivery
task: LOOK141 Prototype restores what it lost against today's console (owner D223: restore all as proposed)
branch: LOOK141-proto-restore off LOOK119-ci-run-prototype
eta: 01:15 UTC (setup 10, read audit 15, 4 pages x 15, shots 15, checks 15)
```
STEP ZERO: `git fetch origin CRSP590-work-notes LOOK119-ci-run-prototype && git show origin/CRSP590-work-notes:docs/work/agent-common.md` and follow it. Research is on the notes branch: `git show origin/CRSP590-work-notes:docs/work/research/<file>` (research-consolidated.html, info-loss-audit.md, github-runs-research.md, avrea-research.md, runs-on-research.md).
Prototype: branch off origin/LOOK119-ci-run-prototype, folder apps/ci-run-prototype/src, run with `pnpm install --frozen-lockfile && pnpm --filter ci-run-prototype dev` (port 5290). Push the branch and open a DRAFT PR into LOOK119-ci-run-prototype before the work; keep docs/work/<TASK>-report.md on the branch current.
Rules: one layout (the active default), same look as the existing prototype pages (reuse ui6 parts, proto.css classes only), CORE-1..CORE-7 from docs/design-system (highest v folder) named per screen; problems first, detail folded, one obvious next action; plain words; realistic demo data in store.ts with presets (?preset=...) for each state. Another agent (LOOK137) edits setup6.tsx: do not touch setup6.tsx. Rebase on LOOK119 before each push; never force-push others work. Checks: prototype typecheck, lint, build. Repo public; never --no-verify; never touch .gitleaksignore/.gitleaks.toml; no AI attribution.
Final message: READY or NOT READY, head sha, PR number, list of screens with their URL+preset, screenshots taken at 1300 and 393 px (paths on the branch under docs/work/shots/<TASK>/).

Work: info-loss-audit.md section 1 and 2 ("Where each item should live"), for every page EXCEPT Setup (machine, runners, repository, images, sizes, add machine: those wait for LOOK137/138/140). In scope:
- Doctor (doctor6.tsx): the server-driven check list (demo: many checks grouped, problems first), runner-removal fixes as Fix-it rows with an in-page confirm, each problem with a Details fold (detail, target, command, needs admin), webhook check with last delivery, leftovers with result per item, "Get this machine ready" wizard opened from the Docker fix.
- Header (ui6.tsx, header part only): "Needs you n" count, runner-service-did-not-start banner with Start, one update line that opens Updates.
- Now: History view (search, folded filters, group by, CSV export) and queue place + expected start on each waiting row; Analytics links land there.
- Analytics (analytics6.tsx): pass rate + pool busy top tiles; waits by label, Tests tables (slowest, flaky, duplicated, no-assert), Guardrails G1-G7 folded; Charts (forecast vs actual, CPU per machine today, run time per day, CSV); Suggestions review fold (now vs after) before Apply + the page for one suggestion (measured, steps, first/last seen, Hide 7 days).
Settings/Help: no change (kept in the console). Do not drop anything the prototype already shows.
