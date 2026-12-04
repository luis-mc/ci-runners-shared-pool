```delivery
task: CRSP601 join part 2 (RELEASE-106)
branch: CRSP601-integration
eta: 20:05 UTC (setup 10 min, merge + doc conflicts 20 min, checks 10 min)
```
STEP ZERO: `git fetch origin CRSP590-work-notes main CRSP601-integration LOOK126-port-design-rules LOOK127-port-shared-parts && git show origin/CRSP590-work-notes:docs/work/agent-common.md` and follow it (toolchain, hooks, no attribution).

Check out CRSP601-integration (head 0a953b51 or later; do not rewrite history). Merge with `git merge --no-ff`: first origin/LOOK126-port-design-rules (#758), then origin/LOOK127-port-shared-parts (#759).
Both wrote design-system next-version entries for the same IDs (rules UX-112..UX-118, components 109..116, words, a CHANGES entry). Resolve to ONE entry per ID:
- ux-rules.md: LOOK126's rule text is the source (it owns T1); add LOOK127's guard-cell detail where LOOK126 has none.
- components.md: one section per component 109..116. Use LOOK127's props/behaviour where they describe the code it actually built in packages/ui; keep LOOK126's purpose, states and rule citations. No duplicate headings.
- content.md: union of the words, no duplicate keys; LOOK126's wording wins on a clash.
- CHANGES.md: one entry (keep LOOK126's id C54, add LOOK127's parts to it).
- review-visuals: regenerate with `design_system.py visuals next-version --apply` (dev-standards scripts at the pin CI uses, see .github/workflows/dev-standards.yml).
- Generated docs (docs/index.html, llms.txt, features/index.md, architecture/decisions.md, docs-map.json): rebuild with docs_index.py build at the CI pin.
- Keep every packages/ui file from LOOK127 as is. No docs/work files on the branch.
Checks: packages/ui vitest + typecheck + lint, console typecheck, design vitest project (`scripts/design`), docs_check.py --strict, design_system checks if present, pre-push hook. Push CRSP601-integration. Do NOT open a PR.
Final message: READY or NOT READY, head sha, how each conflict was resolved, checks.
