# Owner selections from the console v0.1.112 vs prototype compare (21 Dec 2026)

Source of detail: `C:\Users\Luis\AppData\Local\Temp\claude\794ea5571bcdd477\7c008945-0ada-44c2-a2f7-9a62f0921074\scratchpad\compare-112\tools\pages.json` (per page: `slug`, `path`, `recommend_steps`, `review`, shots in `..\shots\`). Report: http://127.0.0.1:5393/index.html. Console (v0.1.112, signed in): http://127.0.0.1:8460. Prototype (review build): http://127.0.0.1:5291, source in `...\8d9789fe-96f1-4364-a479-6b58067a77ad\scratchpad\rev1204\apps\ci-run-prototype\src\themes-css\snap\console\screens`.

Meaning of the choices:
- P (Port prototype to console): make the console page match the prototype page.
- F (Follow the recommendation): do the "Console: ..." steps in `recommend_steps` of that slug. Steps that say "Prototype: take from the console" are prototype-side: do NOT touch the prototype; list them in your report.
- K (Keep console as is): change nothing.
- Data differences (demo data vs the real pool: 8 machines vs 1, etc.) are not gaps.

P: pool-configuration-aws, pool-repositories (add row checkboxes and a "turn on" button to turn on several repositories at once), pool-machines, pool-machines-defaults, pool-machines-id, pool-runners, analytics-queue (also make /analytics/queue reachable from the Analytics section: today only by typing the URL), settings-look, settings-users, settings-tab-updates, settings-metrics, settings-budgets.
F: home, pool-configuration-github, pool-configuration-images, pool-configuration-sizes, pool-configuration-where, pool-configuration-hosted, pool-repositories-issues, pool-machines-issues, pool-machines-add, analytics-suggestions, analytics-savings, analytics-compare, analytics-elsewhere, analytics-failures, analytics-insights (also: not reachable from the Analytics section, only by typing the URL: add it to the section), settings, settings-tab-access, settings-webhooks, settings-notices, settings-audit.
K (no change): repositories, pool-timeline, pool-board, pool-radar, pool-repositories-add, pool-repositories-change, pool-runners-issues, analytics, analytics-charts, analytics-legacy, analytics-tests, analytics-guardrails, settings-sign-in, settings-signin-address, settings-cli-tokens (owner note: "section not acces", unclear; leave and report), settings-updates, settings-port.

Runner creation (own brief, owner decisions same day): `docs/work/runners-from-machine-only-brief.md`.
