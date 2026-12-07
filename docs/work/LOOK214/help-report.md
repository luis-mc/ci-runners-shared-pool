# LOOK214 part Help: report

Branch `LOOK214-help-wip` (from `origin/LOOK214-doctor-help`).

## Built

- Shared part `packages/ui/src/components/DocsLayout.tsx` (component 109): search box and tree of topics at the left, topic in the middle, On this page at the right from 1300 px (under the title below that), Previous and Next. Under 900 px the tree is behind a Topics button. CSS `.ds-docs*` in `components.css` (tokens only); one rule in `layouts/bulletin/bulletin.css` for link colour. Test `DocsLayout.test.tsx`.
- Prototype: `help214.tsx` (screen, `helpPath`, `HELP_PATH`, `fixTopicOf`, `FIX_TOPIC`, `HELP_TOPIC_IDS`), `helptopics214.tsx` (topics as data), `HELP_WORDS` at the end of `words.ts`. `main.tsx` imports `help214` and has `/help/:topic`. `help6.tsx` deleted (nothing else imported it).
- Docs: components.md entry 109, CHANGES.md `C109`, change note `docs/features/web-console/changes/LOOK214.md`.

## Topics (id: title)

Getting started: `what` What crsp is; `add-machine`; `add-repository`; `crsp-page` Read the CRSP page.
Concepts: `pool`; `runner-kinds`; `how-crsp-picks`; `limits`; `live-history`.
Guides: `remove-repository`; `drain-machine`; `change-limits`; `failed-log`; `rerun`; `update`; and one per Doctor fix: `fix-offline`, `fix-draining`, `fix-docker`, `fix-disk`, `fix-mac-queue`, `fix-permission`, `fix-cpu-cap`, `fix-runner`, `fix-service`, `fix-github-only`, `fix-crsp-only`, `fix-webhook`, `fix-leftovers`.
Reference: `words`; `settings` (built from `SETTING_DEFS`, each linked to `/settings/<key>`); `ports`; `cli`.

`fixTopicOf`: `m-*` fix-offline, `drain-*` fix-draining, `perm-*` fix-permission, `rt-*` (runner trouble) fix-runner, and the whole ids `docker`, `disk`, `mac-queue`, `cpucap`, `service`, `gh-only`, `crsp-only`, `webhook`, `leftovers`.

## Checks against the real code (apps/controller)

- Real ports: console default 8460 (`listenaddr.DefaultPort`), agent link 8461, webhook path `/webhooks/github`, `/healthz`. The prototype's demo shows 8443 and 8444; the Ports topic says the real defaults and says the demo differs.
- Real commands used: `crsp machine list|add [--name] [--expires]|join-file --os|drain|resume|remove|leftovers`, `crsp runner list|start|reregister|remove|delete-offline`, `crsp repo list|enable|disable|policy`, `crsp job list|watch`, `crsp update status|check|apply|cancel|auto`, `crsp doctor|restart|backup|open`.
- Doctor INFO commands that do NOT exist in `apps/controller/internal/cli`: `crsp machine add --os macos` (OS is chosen with `machine join-file --os`), `crsp machine reconnect`, `crsp runner cleanup --old-install` (real: `crsp machine leftovers MACHINE`), `crsp runner delete-github NAME` (nearest real: `crsp runner delete-offline NAME`), `crsp runner delete-record NAME` (nearest real: `crsp runner remove NAME`), `crsp webhook test --redeliver last-2` (none). Help uses the real ones; Doctor's INFO block (another agent's file) still shows the old names.

## Checks run

- `pnpm --filter ci-run-prototype typecheck`, `build`: green. `pnpm --filter @crsp/ui typecheck`, `lint`: green. Prettier check on every touched file: green.
- `@crsp/ui` tests: DocsLayout (8) and link-frame (UX-85) green. Four other tests fail in the full run (SearchTable x2, TableExpand x2: a table HScroll wrapper); they are in files this task did not touch and I did not confirm them on the base branch.
- `docs_index.py build` and `docs_check.py --strict`: 0 errors, 0 warnings. Pre-push hook (guards, golangci-lint, prettier, typecheck, lint): passed.
- Render check with Playwright at 360, 393, 1300 px: no horizontal scroll, no console errors.

## Screenshots

`docs/work/LOOK214/shots/help-<index|concept|fix|nope|search|settings|topicsopen>-<360|393|1300>.png` and `help-layout-<bulletin|classic>-1300.png`. No horizontal scroll and no console errors at 360, 393, 1300 px, and under `?layout=bulletin` and `?layout=classic`; the other 15 layouts were rendered at 1300 px without errors or horizontal scroll.

## Open questions

- The tree is not sticky; with 32 topics it scrolls away with the page. Sticky needs the frame's scroll container; left out.
- Doctor INFO commands (above) should be reconciled by the Doctor owner.
