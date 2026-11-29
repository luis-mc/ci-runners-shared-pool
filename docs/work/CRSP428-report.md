# CRSP428 report (RELEASE-81, try 3)

Task: build UX-100 "Short choices sit in one row" (approved by owner, D84/D85) from docs/design-system/next-version into the shared choice part in packages/ui, with a guard at 360/393/1300 px, docs, change notes, draft PR.

Status: READY (see end)

## Steps
1. 11:21 UTC: branch CRSP428-ux100-short-row created from origin/main; this report written and pushed.
2. Setup per agent-common.md (Node 24, gitleaks 8.30.1 sha256 OK, golangci-lint, dev-standards 7f582c8, hooks on). Note: agent-common says branch from CRSP383-integration; this brief says origin/main and a PR to main, so the brief wins.
3. Built: `isShortChoiceRow` + `data-short` on `.ds-choice` in packages/ui Fields.tsx (picked from data: 2-4 answers, 1-2 words, no detail/description/preview/swatch/extra/disabled reason); components.css wrapping flex row, nowrap inside an answer. Guard: dom-layout.ts rule 13 `choice-row` (runs on every route at 360/393/1300 via ux-routes.spec). Tests: ux100-short-row.test.tsx, dom-layout-judge.test.ts: 15/15 pass.
   Decision: a list whose answers carry a disabled reason (viewer role, macOS CPU cap) keeps rows, since the reason is a line beside each answer (UX-100 "no description").
4. Push 1 (code + guard): pre-push hook passed (G4 sleep lines are in files not touched). Full vitest packages/ui, apps/controller-console, scripts/design: 169 files, 1579 tests pass.
5. Docs: next-version CHANGES line now "approved by the owner 29 Nov 2026, built in CRSP428"; UX-100 and component 13 Short row marked built with their guard; web-console R5.187; machines spec row; Proof lines; change notes CRSP428 (web-console, machines); docs_index build; design_system visuals --apply; docs_check --strict 0 errors 0 warnings.
6. Real browser check (bin/crsp built locally, Chromium /opt/pw-browsers): ux-routes `ux layout` for machines and settings/themes routes, dark+light: 14 passed. Throwaway probe (not committed) stripping data-short makes `choice-row` fire on Add a machine, machine page and Themes. Temp files removed.
7. Draft PR #528 to main opened (no attribution, design-system checklist in body). Waiting for CI on head.
8. CI on head 4667d528 (11:35-11:36 UTC): CI success, dev-standards success, website success. Note: the CI workflow took ~7 s on the draft (heavy jobs likely run on the ready PR / join).

Status: READY. PR #528 (draft, to main).
