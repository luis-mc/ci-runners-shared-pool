# CRSP740 brief: port Help from the review prototype to the console

Owner, 07 Dec: "port Help to console app". Rides RELEASE-130 (task CRSP739). Branch `CRSP740-help-port` from `origin/main`, draft PR to `main`. Do not mark it ready; the orchestrator joins it.

## Step zero (~15 min)
- `git fetch origin CRSP590-work-notes main LOOK218-images-github-settings && git show origin/CRSP590-work-notes:docs/work/agent-common.md`; do its Setup line (Node 24, hooksPath, pnpm install, gitleaks into ~/bin, Go toolchain go1.27.4 + golangci-lint, ~/bin first on PATH).
- `git checkout -b CRSP740-help-port origin/main`. Push the branch and open the draft PR first, with `docs/work/CRSP740/report.md` as a start note. Keep the report current; push after every step.

## Source (the design the owner approved)
- Prototype Help: `git show origin/LOOK218-images-github-settings:apps/ci-run-prototype/src/help214.tsx` and `.../helptopics214.tsx` (topics, groups Getting started / Concepts / Guides / Fixes, search, flow boxes, numbered steps, action buttons, Previous/Next), words in `.../words.ts` (HELP_WORDS) and the shared `packages/ui` parts it uses (`DocsLayout`, `DocSearch`, prose parts).
- Two owner changes made after that branch, apply them too:
  1. No "On this page" column: Help passes no `onThisPage` list to `DocsLayout`.
  2. `DocsLayout` renders the `<aside>` only when there is a list (`{toc ? <aside ...> : null}`), and the 3-column grid at >=1300 px applies only to `.ds-docs:has(> .ds-docs__aside)`, so Help uses the full width.
- Run the prototype to compare: `pnpm --filter ci-run-prototype dev` on that branch, route `/help/what` and each topic.

## Work
1. Replace the console's current Help (`apps/controller-console/src/screens/help/`, `Help.tsx`, `HelpTerm.tsx`, `JobPathPicture.tsx`, its route in `App.tsx`) with the prototype's Help: same topics, groups, order, words, search, flow boxes, steps, buttons, Previous/Next, deep links `/help/<topic>`. One Help, no second implementation: delete what the new Help replaces; keep `HelpTerm` only if other screens still use it (grep).
2. Bring `DocsLayout` (and any part Help needs) into the shared UI package the console uses, if the console's copy differs; one component per concept, no page-local CSS, no `style=` with layout or colour.
3. Links and buttons inside topics point to console routes. Map each prototype route to the console route that exists today (read `App.tsx` and `oldPaths`); if a target page does not exist in the console yet, show the text without a link (never a dead link) and list it in the report.
4. Words: all user-visible text in the console's content/words file and `docs/design-system/next-version/content.md` where new.
5. Feature spec: update the Help part of the console feature spec and add a change note (`docs_fold.py note --doc features/<feature> --task CRSP740 --change minor --text "..."`). Regenerate generated docs only with the luismc-docs version CI pins (`.github/workflows/dev-standards.yml`), never an older local copy.

## Checks before READY
- Console typecheck, lint, unit tests (`apps/controller-console`, `packages/ui` if touched), update `Help.test.tsx` for the new Help.
- Playwright specs that cover Help: update them to the new Help and run them (changed specs must pass the e2e push gate: `.delivery/gate-result.json`). Never rename, skip or quarantine a spec.
- Screen-by-screen parity: open prototype `/help/<topic>` and console `/help/<topic>` for every topic at 1300 and 393 px, compare text, order, boxes, buttons; list any difference in the report. No console errors, no sideways scroll.
- Secret scan passes. dev-standards checks green locally where they run.
- Screenshots (console `/help/what` 1300 and 393, one Fix topic) into `docs/work/CRSP740/`.

## Rules
Never `--no-verify`, never bypass hooks, never `DELIVERY_FREEZE_OVERRIDE`, never touch `.gitleaksignore`/`.gitleaks.toml`. No AI attribution or Co-Authored-By. `docs/work` stays on your branch. Never name third-party runner services. Final message, first line READY or NOT READY, then branch head sha, PR number, what changed, parity result, dead-link list, what is left.
