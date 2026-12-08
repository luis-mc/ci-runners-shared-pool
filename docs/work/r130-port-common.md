# RELEASE-131: port the prototype's Doctor, Analytics and Settings into the console (owner, 07 Dec 23:50)

Owner: "during the night port prototype Doctor, Analytics and Settings into the console app". Three agents run at once, one per area: CRSP745 Doctor, CRSP746 Analytics, CRSP747 Settings. Read `agent-common.md` (setup, docs, commits, spec rule) first; this file overrides its branch and PR lines.

## Length (read this)
This is an overnight task of several hours. Never stop because the work is large, and never end a run with "plan only": port piece by piece in the order of your report's plan, commit and push after each piece, keep going until every page is ported and checked. NOT READY is only for a real blocker (a missing API you cannot add, a failing check you cannot fix), never for size.

Docs pin: build the docs index with dev-standards `db9a623efdfc8d8efb95b3db3af65ab3f26d7ac7` (the pin in `.github/workflows/dev-standards.yml`); the pre-push hook checks against it.

## Source and target
- Source of truth: the owner's review build, branch `origin/LOOK145-review-1207`, folder `apps/ci-run-prototype/src` (routes in `main.tsx`; the area's screens are imported there). Run it: worktree of that branch, `pnpm install --frozen-lockfile`, `pnpm --filter ci-run-prototype dev` (port 5290).
- Target: `apps/controller-console` with the shared UI package `packages/ui` (the same package the prototype uses). Today's console addresses come from `apps/controller-console/src/screens/crsp/common/paths.ts`; routes in `screens/crsp/routes.tsx`.
- Data: the real API (`apps/controller/internal/api`, OpenAPI contract). Use what exists. Where the prototype shows data the API lacks, add the smallest API field or endpoint with Go tests (go test -race on touched packages), or, if that is large, show the honest empty state and list the gap in the report as an owner question. Never show mock data in the console.

## Branch and PR
- `git fetch origin CRSP744-integration CRSP590-work-notes LOOK145-review-1207`; `git checkout -b <your branch> origin/CRSP744-integration` (RELEASE-129's finished code).
- Push the report (`docs/work/<TASK>/report.md`) within 10 minutes, then after every step.
- Open a DRAFT PR to `CRSP744-integration` with `gh api repos/luis-mc/ci-runners-shared-pool/pulls -f title='<TASK>: ...' -f head=<branch> -f base=CRSP744-integration -F draft=true -f body=@body.md`. Never mark ready, never merge, never comment, never push CRSP744-integration or main. If the PR call is refused, keep working and say so.
- Do not wait for CI. The orchestrator joins all three and runs CI once on the release.

## Port rules (the last port took 6 fix waves: match every detail)
- Same layout, order, words, states, busy/disabled reasons, empty states, actions, tabs and addresses as the prototype, at 1300, 393 and 360 px, in the Radar, Terminal and Bulletin layouts.
- Shared parts from packages/ui only, one component per concept; no app CSS, no `style=` with layout or colour, no hand-made button, bar, table or tab row. Shared parts that the prototype uses but the console lacks move into packages/ui (with tests), never copied into the page.
- Words: every user-visible word in design-system next-version content.md, with a CHANGES entry for each new word, rule or part.
- Remove the console's old page modules for your area once the new ones are mounted; old addresses either redirect to the new address or go, and `oldPaths.test.ts` must stay green.
- e2e: never commit a spec file (cloud cannot pass the e2e gate). Write each new or changed spec into `docs/work/<TASK>/specs.patch` (git diff of e2e/ only) and commit that.
- Parity check before READY (owner rule): open each prototype page and the console page side by side, same preset, at 1300 and 393 px; write a per-detail difference list in the report. READY only when the list is empty or each gap is an owner question. Screenshots into docs/work/<TASK>/.

## Not yours
- Only your area's routes, nav entry and page modules, plus parts you move into packages/ui. If you must change a shared part another area also uses, add to it (new prop) without changing what it does today, and say so in the report.
- routes.tsx and content.md/CHANGES.md are shared: add your own block; the orchestrator merges.

## Checks before READY
`pnpm -r typecheck`, `pnpm -r lint`, controller-console and packages/ui unit tests, Go tests for touched packages, `docs_check --strict` 0/0, scripts/design scans, headless screenshots at 360, 393, 1300 px of every ported page with no console errors and no sideways scroll. Final message first line READY or NOT READY, then head sha, PR number, pages ported, API gaps and owner questions.

## Shared UI (orchestrator, 08 Dec 00:40)
`packages/ui` on the review build (`origin/LOOK145-review-1207`) differs from the console's in 316 files. Do NOT sync the whole package. Bring only the shared parts your pages need, and copy each such file unchanged from `origin/LOOK145-review-1207` (`git checkout origin/LOOK145-review-1207 -- packages/ui/src/...`), so two areas that need the same part bring identical bytes and the join has no conflict. Never hand-edit a copied part; if a copied part breaks an existing console page, fix the page, not the part, and say so in the report. A full package sync is an open owner decision.
