# CRSP776: join RELEASE-131 conflicts (08 Dec 15:30, owner away: "do not block agents")

Branch CRSP744-integration (head 47692d5f9) holds main (RELEASE-133) plus CRSP749, CRSP752, CRSP755. Merge these, in this order, one `git merge --no-ff origin/<branch>` each, commit message `Join <branch>`:

1. CRSP753-ui-sync — owns packages/ui (synced to the review build, D393) and e2e guards (D427-D431).
2. CRSP745-port-doctor
3. CRSP754-analytics-legacy
4. CRSP746-port-analytics (stacked on an older CRSP754; take CRSP754's newer lines where they overlap)
5. CRSP768-images-parity
6. CRSP769-audit-picker
7. CRSP770-pool-pages

Do NOT join CRSP767-screens-parity: it is still being built and the session joins it later.

Conflict rules:
- packages/ui/src/layouts/radar/Frame.tsx: keep CRSP753's synced version, then re-apply what main's CRSP759 change did there (the command line under the menu is gone; see `git show 52b5704c fb8af42a -- packages/ui`), then each later branch's own change.
- apps/controller-console/src/screens/analytics/Suggestions.tsx: keep both sides' behaviour (main CRSP759/766 + CRSP754 Legacy tab + CRSP746 port).
- docs/design-system/next-version/CHANGES.md: keep every entry; renumber clashing C-numbers upward, never drop one.
- docs/design-system/next-version/review-visuals/index.html and every generated doc (docs/index.html, docs/llms.txt, docs/features/index.md, docs/architecture/decisions.md, docs/docs-map.json): take either side, then after the last merge rebuild with the PINNED tool `python3 .dev-standards-tools/claude/plugins/docs/scripts/docs_index.py build` (the pre-push hook rejects any other build) and commit.
- A conflict you cannot resolve with confidence: take the later branch, note it in the report, continue.

After the merges: `pnpm install --frozen-lockfile`; `pnpm -r typecheck`; `pnpm exec vitest run` in apps/controller-console and packages/ui; `go build ./...`; `go vet ./apps/controller/...`. Fix what the joins broke (no behaviour changes beyond making both sides work). Push after every 2 merges (normal push; pre-push hook runs; never --no-verify). Setup: Cloud recipe in `docs/work/agent-common.md` on CRSP590-work-notes (Node 24, GOTOOLCHAIN go1.27.4, golangci-lint v2.15.0 first on PATH, gitleaks via go install). No e2e: the release PR's CI runs it.

Report in docs/work/CRSP776/report.md on CRSP590-work-notes is NOT possible for you (no push rights needed there); write your report as the PR-free final message instead. Final message first line READY or NOT READY, then: joined list, each conflict and how you resolved it, checks run.
