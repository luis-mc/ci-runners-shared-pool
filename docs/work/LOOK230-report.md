# LOOK230 report: shared wizard part, failed label and stopped state (D386)

Status: IN PROGRESS

## Steps
- [x] Setup (Node 24, pnpm, gitleaks, golangci-lint, docs scripts), branch from origin/LOOK145-review-1207
- [x] next-version design-system change + CHANGES entry (UX-30, component 4, content.md, CHANGES LOOK230)
- [x] Wizard part: `tryAgainLabel` prop; stopped stays on work step with Status "Stopped"; unit tests added (18 pass)
- [x] Remove wizards pass "Retry" (words.ts REMOVE_WORDS.retry)
- [ ] Checks: typecheck, eslint, vitest scripts/design, part unit tests, headless 360/393/1300
