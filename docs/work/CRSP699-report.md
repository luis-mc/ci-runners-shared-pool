# CRSP699 report
- Added scripts/ci/prepush_docs_fresh.py, called from .githooks/pre-push once per pushed ref. Skips when the range has no docs/ change; otherwise builds docs_index.py in a temporary worktree of the pushed commit and refuses if a generated file changed. Working tree never edited.
- Pin read from .github/workflows/dev-standards.yml (luis-mc/dev-standards `ref:`); cached in .dev-standards-tools/ (added to .gitignore), fetched only when the pin changes.
- Fail open: no git/network/pin gives a warning and the push goes on (CI G1 still runs).
- Tests: scripts/ci/test_prepush_docs_fresh.py, 6 pass (skip, stale, fresh, pin read, pin passed, fail open). Manual real run: stale title edit refused (3 files named), tree untouched.
- Docs: guide section in agent-delivery-details.md, change note features/operations CRSP699, index rebuilt, docs_check --strict 0/0.
