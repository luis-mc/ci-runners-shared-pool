# Part 4 console port: common brief (read with agent-common.md)

Goal: port the approved prototype (branch `origin/LOOK119-ci-run-prototype`, pinned `d39fc0e8`, folder `apps/ci-run-prototype/src`: `store.ts`, `ui6.tsx`, `setup6.tsx`, `doctor6.tsx`, `analytics6.tsx`, `settings6.tsx`, `help6.tsx`, `main.tsx`, `proto.css`) into the real console (`apps/controller-console`, shared UI `packages/ui`), so the console looks and behaves exactly like the prototype. The last port missed many UX details and took 6 fix waves: match every detail (layout, order, words, states, busy/disabled, empty states, actions, widths 1300 and 393 px).

Run the prototype locally: `git worktree add /tmp/proto origin/LOOK119-ci-run-prototype && cd /tmp/proto && pnpm install --frozen-lockfile && pnpm --filter ci-run-prototype dev` (port 5290). Presets: `?preset=offline|docker|disk|flaky|draining|macqueue|burst|quiet&pause=1`, `?problem=docker,disk`, `?layout=<slug>`.

## Releases (only built tasks join; each area switches whole in one release)
- RELEASE-106 (CRSP601) foundations, no visible change: LOOK126 T1 design system, LOOK127 T2 shared parts, LOOK128 T3 parity harness, LOOK129 T4 route/nav split, CRSP602 T5 OpenAPI contract + stubs, CRSP603 T6 audit sentences, CRSP604 T7 analytics range/trends/causes.
- RELEASE-107: Settings, Audit log, Help pages + backend (runner pause/drain, repo Actions settings + runs-on mode + PR state, Doctor fix engine, agent StartEngine/CleanDisk, rerun/cancel, shortest-first order, reconnect via another machine).
- RELEASE-108 Analytics. RELEASE-109 Doctor. RELEASE-110 Setup (retires the per-layout templates).

## Owner decisions (04 Dec 2026)
- Nav keeps Overview and Pool until the round 1 port; Setup/Doctor/Analytics/Settings/Help change.
- One shared page body in all 16 layouts; retire the `machines`, `machine`, `addMachine`, `repositories`, `suggestions`, `look` layout templates (in RELEASE-110).
- Settings not in the prototype (CLI tokens, tray links, webhooks, App key, sign-in address, metrics, backups, config export, agent installers, budgets) become rows in System or Advanced, same RowList, each opens alone with its own Save. No Update channel row.
- Queue order: Oldest first, Shortest first (new: by the job's median duration), Fair share.
- Analytics: Insights, Tests, Guardrails, Finding pages, Queue analysis become extra More rows; one range (1/7/14/30/90 d, default 14) for every number and chart on Analytics and all sub-pages.
- Audit: people by default as sentences; machine report rows saved only when facts change; IDs under Details.
- Doctor: crsp's "Fix it" first; manual per-OS steps folded under "I'll do it myself", shown first only when crsp cannot fix. Offline machine: reconnect via another machine (tray or another agent on the same network sends wake/restart). Agent gains Start engine and Clean disk: fixed allowlist, only for a finding of the latest check, admin role, audit row per fix, manual fallback (Windows Docker Desktop).
- GitHub App: Re-run/Cancel use optional `actions: write`, asked on first use through the grant flow. runs-on PR: optional `contents: write` + `pull_requests: write`, `pull_request` event (owner adds once; crsp shows steps); any repo admin of a PR-mode repo, remove the `luis-mc` gate. Actions-settings read uses existing permissions; add optional `administration: read` only if a test proves it is needed. Optional permissions never show as missing.
- Addresses: use the prototype's (`/setup/sizes`, `/setup/repos/add`, `/setup/repos/<owner>/<repo>`); no redirects.
- Design system: new rules and parts go into `docs/design-system/next-version` in RELEASE-106 and are promoted to v5 when it lands.

## Acceptance for every UI task (owner rule)
- Parity pairs from the T3 harness (or by hand until it exists): prototype vs console, same page and preset, at 1300 and 393 px, Radar full; Terminal and Bulletin default preset; 16-layout smoke at 1300.
- A per-detail difference list in the PR body. READY only when it is empty, or each gap is listed as an owner question.
- AGENTS.md design-system checklist; no app CSS; no growth of `ux-fixme.ts` or `scripts/design/*.known.json`; every changed e2e assertion names the prototype detail it checks (never weaken a spec).

## Shared rules
Repo is PUBLIC: no security detail beyond what the code needs. Never touch `.gitleaksignore`/`.gitleaks.toml`; never `--no-verify`; never `DELIVERY_FREEZE_OVERRIDE`. Branch `<TASK>-<slug>` off origin/main, push first, open a DRAFT PR into main, keep `docs/work/<TASK>-report.md` on the branch current. Final message: READY or NOT READY, head sha, what was built, tests and CI runs, parity list.
