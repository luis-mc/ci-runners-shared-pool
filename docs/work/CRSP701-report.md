# CRSP701 report
- Draft filter: dev-standards.yml (types + job `if`, workflow_dispatch added), installer.yml (job `if`), installer-unix.yml (root job `build` `if`; dependents need it). package.yml, tray-smoke.yml, windows-msi-check.yml, ci.yml already had it. website.yml: no draft filter, left as is (not in the list; flag for owner). train-cleanup.yml: `closed` only, not CI, untouched.
- Same-tree gate: scripts/ci/same_tree_gate.py + .github/actions/same-tree-gate. gate job in dev-standards, installer, package, tray-smoke; ci.yml runs it first in `decide` (old ci_skip_check.py is the fallback). installer-unix has no push trigger, no gate. release.yml, base-image.yml untouched.
- Required check `checks` (dev-standards) only matters on PRs; gate never skips there. Skipped jobs on push count as green.
- Tests: pytest scripts/ci/test_same_tree_gate.py 12 passed.
- actionlint: not available (go install denied); YAML parsed with PyYAML only.
- Docs: guide section "Where CI runs", observability spec + change note CRSP701, docs_check --strict 0/0.
