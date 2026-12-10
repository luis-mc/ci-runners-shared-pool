# CRSP801 report

Status: NOT READY.

Installer: dev-standards main a2af0639 (delivery plugin 1.94.1), `delivery_ci_install.py update --track ts,go`.
Dry run: docs/work/CRSP801-dryrun.txt. Result: 15 written, 1 merged (gate.json), 38 kept (project changes), 6 differs, 32 same.
Reproduce: run the installer command above against a clean checkout.

Blockers:
1. The installer does not edit .delivery/config.json, ci.yml, package.yml, smoke.json, ci-areas.json or .gitleaks.toml. It lists them as "differs" and never writes them. There is no installer edit to .gitleaks.toml. The template would only drop 4 allowlist lines of this repo (crsp-stale-reload, s3cret-signing-key, whsec-...-SIGNING, MIN_SECRET), which is a hand edit, not D481's "exactly the installer's edit".
2. The pre-commit secret scan flags 2 installer files (.github/actions/rerun-narrow/action.yml:37 `GH_TOKEN: ${{ inputs.github-token }}`; scripts/delivery/same_tree_pass.py:108,116). Not bypassed (no --no-verify, no ignore file change).
3. The installer's merged scripts/delivery/gate.json adds steps (lint-ts, typecheck-ts) that run `pnpm turbo ...`; this repo has no turbo (`Command "turbo" not found`, exit 254), so the pre-push gate fails with it. Installer output was reverted from the branch; nothing of it is committed.
