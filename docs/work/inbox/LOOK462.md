# LOOK462: change of base (17 Dec 15:05)

PR #1079 (LOOK437-integration, head 6275859e) was merged into main at 14:57 by a tool, with CI red. LOOK437-integration is gone. main = 3ac08112 has the same tree as 6275859e.
- Keep your branch and draft PR #1080 (base main). Before you push your fixes, `git fetch origin main && git merge origin/main` (same content; should be clean).
- Your fixes now fix main forward. Everything else in your brief stands (gate with `--base-ref origin/main --no-publish`).
- Also include this generated-docs fix: run `python3 <docs scripts>/design_system.py visuals` (from .dev-standards-tools) so docs/design-system/next-version/review-visuals/index.html is current; dev-standards "Docs check (strict)" warned DS4 on it.
